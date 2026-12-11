// @vitest-environment node
import sharp from 'sharp';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BFLAdapter,
  GeminiAdapter,
  OpenAIAdapter,
  openAISize,
  XAIAdapter,
  ByteDanceAdapter,
  FalAdapter,
  seedreamSize,
  sanitizeModelOptions,
  ModelOptionsError,
  ProviderAdapterError,
  getAdapterForModel,
  resolveModel,
  setSvgSanitizer,
} from '@/server/adapters';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async (host: string) =>
    host === 'sneaky.example.com' ? [{ address: '10.0.0.5', family: 4 }] : [{ address: '93.184.216.34', family: 4 }],
  ),
}));

const fetchMock = vi.fn();

/** Advance fake timers until a promise settles, giving real async work (sharp, streams) time to finish. */
async function settleWithTimers(promise: Promise<unknown>): Promise<void> {
  let done = false;
  promise.then(() => (done = true), () => (done = true));
  for (let i = 0; i < 200 && !done; i += 1) {
    await vi.advanceTimersByTimeAsync(3000);
    await new Promise((resolve) => setImmediate(resolve));
  }
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setSvgSanitizer(null);
});

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const b64 = (s: string | Uint8Array): string => Buffer.from(s).toString('base64');
const bodyOf = (call: unknown[]): Record<string, unknown> =>
  JSON.parse((call[1] as { body: string }).body) as Record<string, unknown>;

async function png(w: number, h: number, alpha = false): Promise<Uint8Array> {
  const buf = await sharp({
    create: {
      width: w,
      height: h,
      channels: alpha ? 4 : 3,
      background: alpha ? { r: 0, g: 0, b: 0, alpha: 0 } : { r: 200, g: 10, b: 10 },
    },
  })
    .png()
    .toBuffer();
  return new Uint8Array(buf);
}

describe('adapter selection', () => {
  it.each([
    ['nano-banana-3', GeminiAdapter],
    ['gemini-3-pro-image-preview', GeminiAdapter],
    ['gpt-image-2.6-sunburst', OpenAIAdapter],
    ['gpt-image-2.5-flare', OpenAIAdapter],
    ['flux-2-pro', BFLAdapter],
  ])('%s -> adapter class', (id, cls) => {
    expect(getAdapterForModel(id).adapter).toBeInstanceOf(cls);
  });
});

describe('GeminiAdapter', () => {
  it('normalizes single-turn generateContent for non-Interactions models', async () => {
    const fakePng = new TextEncoder().encode('\x89PNG\r\n\x1a\nfake');
    fetchMock.mockResolvedValueOnce(
      json({
        candidates: [
          { content: { parts: [{ inlineData: { data: b64(fakePng), mimeType: 'image/png' } }] } },
        ],
      }),
    );
    const result = await new GeminiAdapter().generate({
      model: resolveModel('gemini-3-pro-image-preview'),
      apiKey: 'test-gemini-key',
      prompt: 'studio product shot',
      imageBytes: new TextEncoder().encode('input-bytes'),
      mimeType: 'image/jpeg',
      aspectRatio: '1:1',
      resolution: '2K',
      outputMimeType: 'image/png',
    });
    expect(result.provider).toBe('gemini');
    expect(result.modelId).toBe('gemini-3-pro-image-preview');
    expect(result.apiModelId).toBe('gemini-3-pro-image');
    expect(result.assets).toHaveLength(1);
    expect(Buffer.from(result.assets[0]!.data)).toEqual(Buffer.from(fakePng));
    expect(result.assets[0]!.mimeType).toBe('image/png');

    const [url, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string> }];
    expect(url).toContain('models/gemini-3-pro-image:generateContent');
    expect(init.headers['x-goog-api-key']).toBe('test-gemini-key');
    const body = bodyOf(fetchMock.mock.calls[0]!) as {
      generationConfig: { imageConfig: unknown; responseMimeType: string };
    };
    expect(body.generationConfig.imageConfig).toEqual({ aspectRatio: '1:1', imageSize: '2K' });
  });

  it('normalizes auth errors', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('{"error":{"status":"PERMISSION_DENIED","message":"API key invalid"}}', { status: 403 }),
    );
    const err = await new GeminiAdapter()
      .generate({
        model: resolveModel('nano-banana-3'),
        apiKey: 'bad',
        prompt: 'test',
        imageBytes: new Uint8Array([1]),
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderAdapterError);
    expect((err as ProviderAdapterError).statusCode).toBe(401);
    expect((err as ProviderAdapterError).provider).toBe('gemini');
  });

  it('normalizes rate limit as retryable', async () => {
    fetchMock.mockResolvedValueOnce(new Response('RESOURCE_EXHAUSTED', { status: 429 }));
    const err = (await new GeminiAdapter()
      .generate({ model: resolveModel('nano-banana-3'), apiKey: 'k', prompt: 'p' })
      .catch((e: unknown) => e)) as ProviderAdapterError;
    expect(err.statusCode).toBe(429);
    expect(err.retryable).toBe(true);
  });

  it('rejects too many reference images', async () => {
    await expect(
      new GeminiAdapter().generate({
        model: resolveModel('nano-banana-3'),
        apiKey: 'k',
        prompt: 'p',
        imageBytes: new Uint8Array([1]),
        referenceImages: Array.from({ length: 14 }, () => ({ data: new Uint8Array([1]) })),
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('uses Interactions API for multi-turn and flags expired interactions', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ id: 'int_2', outputs: [{ type: 'image', data: b64('img'), mime_type: 'image/png' }] }),
    );
    const adapter = new GeminiAdapter();
    const result = await adapter.generate({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      prompt: 'make it blue',
      multiTurn: true,
      previousInteractionId: 'int_1',
      transparentBackground: true,
      aspectRatio: '16:9',
      resolution: '1K',
    });
    expect(result.interactionId).toBe('int_2');
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url.endsWith('/interactions')).toBe(true);
    const body = bodyOf(fetchMock.mock.calls[0]!);
    expect(body.previous_interaction_id).toBe('int_1');
    expect(body.store).toBe(true);
    expect(body.response_format).toMatchObject({
      type: 'image',
      mime_type: 'image/png',
      aspect_ratio: '16:9',
      image_size: '1K',
      background: 'transparent',
    });

    fetchMock.mockResolvedValueOnce(new Response('Interaction int_1 not found', { status: 404 }));
    const err = (await adapter
      .generate({
        model: resolveModel('nano-banana-3'),
        apiKey: 'k',
        prompt: 'x',
        previousInteractionId: 'int_1',
      })
      .catch((e: unknown) => e)) as ProviderAdapterError;
    expect(err.interactionExpired).toBe(true);
    expect(err.statusCode).toBe(410);
  });

  it('rejects multi-turn on unsupported model', async () => {
    await expect(
      new GeminiAdapter().generate({
        model: resolveModel('gemini-3-pro-image-preview'),
        apiKey: 'k',
        prompt: 'x',
        multiTurn: true,
      }),
    ).rejects.toThrow(/does not support multi-turn/);
  });

  it('sends binary masks as base_image + mask annotations', async () => {
    const base = await png(64, 64);
    const maskRaw = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .png()
      .toBuffer();
    fetchMock.mockResolvedValueOnce(
      json({ id: 'i', outputs: [{ type: 'image', data: b64('o'), mime_type: 'image/png' }] }),
    );
    await new GeminiAdapter().generate({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      prompt: 'edit',
      multiTurn: true,
      maskMode: 'binary',
      imageBytes: base,
      maskBytes: new Uint8Array(maskRaw),
      resolution: '1K',
    });
    const input = (bodyOf(fetchMock.mock.calls[0]!).input as Array<Record<string, unknown>>);
    expect(input[1]!.annotations).toEqual([{ type: 'image_metadata', reference_type: 'base_image' }]);
    expect(input[2]!.annotations).toEqual([{ type: 'image_metadata', reference_type: 'mask' }]);
  });

  it('rejects binary masks at 4K and mismatched mask sizes', async () => {
    const adapter = new GeminiAdapter();
    const base = await png(64, 64);
    const mask = await png(32, 32);
    const common = {
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      prompt: 'p',
      multiTurn: true,
      maskMode: 'binary' as const,
      imageBytes: base,
      maskBytes: mask,
    };
    await expect(adapter.generate({ ...common, resolution: '4K' })).rejects.toThrow(/up to 2K/);
    await expect(adapter.generate({ ...common, resolution: '1K' })).rejects.toThrow(/must match/);
  });

  it('decomposes layers with alignment metadata', async () => {
    const l0 = await png(16, 16);
    const l1 = await png(16, 16, true);
    fetchMock.mockResolvedValueOnce(
      json({
        id: 'dec1',
        outputs: [
          { type: 'thought', text: 'hmm' },
          { type: 'image', data: b64(l0), mime_type: 'image/png' },
          { type: 'image', data: b64(l1), mime_type: 'image/png', name: 'Logo' },
        ],
      }),
    );
    const result = await new GeminiAdapter().decomposeLayers({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      imageBytes: await png(16, 16),
      thinkingLevel: 'high',
    });
    expect(result.layers).toHaveLength(2);
    expect(result.layers[0]!.name).toBe('Background');
    expect(result.layers[1]!.name).toBe('Logo');
    expect(result.layers[0]!.metadata.hasAlpha).toBe(false);
    expect(result.layers[1]!.metadata.hasAlpha).toBe(true);
    expect(result.canvasWidth).toBe(16);
    expect(result.alignmentGuaranteed).toBe(false);
    expect(result.layers[0]!.metadata.offsetX).toBe(0);
    expect(result.interactionId).toBe('dec1');
    expect(bodyOf(fetchMock.mock.calls[0]!).generation_config).toEqual({ thinking_level: 'high' });
  });

  it('rejects decomposition on unsupported models', async () => {
    await expect(
      new GeminiAdapter().decomposeLayers({
        model: resolveModel('gemini-3-pro-image-preview'),
        apiKey: 'k',
        imageBytes: new Uint8Array([1]),
      }),
    ).rejects.toThrow(/does not support native layer decomposition/);
  });

  it('generates SVG layers via injected sanitizer', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><g id="a"/></svg>';
    fetchMock.mockResolvedValueOnce(
      json({ outputs: [{ type: 'text', mime_type: 'image/svg+xml', text: svg }] }),
    );
    const sanitizer = vi.fn(async (raw: Uint8Array) => ({
      svgText: new TextDecoder().decode(raw),
      width: 10,
      height: 10,
      viewBox: null,
      layers: [{ id: 'a', name: 'a', tag: 'g', order: 0, editableText: false, hasRaster: false }],
      warnings: [],
    }));
    setSvgSanitizer(sanitizer);
    const result = await new GeminiAdapter().generateSvgLayers({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      prompt: 'a logo',
      resolution: '1K',
    });
    expect(result.svgText).toBe(svg);
    expect(result.layers[0]!.id).toBe('a');
    expect(bodyOf(fetchMock.mock.calls[0]!).store).toBe(false);
  });

  it('validates SVG layering inputs and sanitizer failures', async () => {
    const adapter = new GeminiAdapter();
    const model = resolveModel('nano-banana-3');
    await expect(adapter.generateSvgLayers({ model, apiKey: 'k', resolution: '4K', prompt: 'x' })).rejects.toThrow(
      /1K' and '2K'/,
    );
    await expect(adapter.generateSvgLayers({ model, apiKey: 'k' })).rejects.toThrow(/source image or a text prompt/);

    fetchMock.mockResolvedValueOnce(
      json({ outputs: [{ mime_type: 'image/svg+xml', data: b64('<svg/>') }] }),
    );
    setSvgSanitizer(async () => {
      throw new Error('bad');
    });
    await expect(adapter.generateSvgLayers({ model, apiKey: 'k', prompt: 'x' })).rejects.toThrow(
      /failed security sanitization/,
    );
  });
});

describe('OpenAIAdapter', () => {
  it('sends a JSON edit request and decodes the response', async () => {
    const fakeImg = new TextEncoder().encode('fake-openai-png');
    fetchMock.mockResolvedValueOnce(json({ data: [{ b64_json: b64(fakeImg) }] }));
    const result = await new OpenAIAdapter().generate({
      model: resolveModel('gpt-image-2.6-sunburst'),
      apiKey: 'test-openai-key',
      prompt: 'clean white studio',
      imageBytes: new TextEncoder().encode('input'),
      referenceImages: [{ data: new TextEncoder().encode('ref'), mimeType: 'image/png' }],
      aspectRatio: '3:2',
      resolution: '1K',
      quality: 'high',
    });
    expect(result.provider).toBe('openai');
    expect(Buffer.from(result.assets[0]!.data)).toEqual(Buffer.from(fakeImg));
    expect(result.assets[0]!.mimeType).toBe('image/png');

    const [url, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe('https://api.openai.com/v1/images/edits');
    expect(init.headers.Authorization).toBe('Bearer test-openai-key');
    const body = JSON.parse(init.body) as Record<string, unknown> & { images: { image_url: string }[] };
    expect(body.model).toBe('gpt-image-2.6-sunburst');
    expect(body.quality).toBe('high');
    expect(body.input_fidelity).toBeUndefined();
    expect(body.size).toMatch(/^\d+x\d+$/);
    expect(body.images).toHaveLength(2);
    expect(body.images[0]!.image_url.startsWith('data:image/jpeg;base64,')).toBe(true);
  });

  it('requests transparency only on models that support it', async () => {
    fetchMock.mockImplementation(async () => json({ data: [{ b64_json: b64(new Uint8Array([1])) }] }));
    const base = { apiKey: 'k', prompt: 'p', imageBytes: new Uint8Array([1]), transparentBackground: true };
    await new OpenAIAdapter().generate({ ...base, model: resolveModel('gpt-image-2.6-flare') });
    await new OpenAIAdapter().generate({ ...base, model: resolveModel('gpt-image-2.5-flare') });
    const bodies = fetchMock.mock.calls.slice(-2).map((c) => JSON.parse((c[1] as { body: string }).body) as Record<string, unknown>);
    expect(bodies[0]!.background).toBe('transparent');
    expect(bodies[1]!.background).toBeUndefined();
  });

  it('computes valid OpenAI sizes', () => {
    for (const ratio of ['1:1', '4:5', '9:16', '16:9', '21:9', '2:3']) {
      for (const res of ['1K', '2K']) {
        const [w, h] = openAISize(ratio, res).split('x').map(Number) as [number, number];
        expect(w % 16).toBe(0);
        expect(h % 16).toBe(0);
        expect(w * h).toBeGreaterThanOrEqual(655_360);
        expect(w * h).toBeLessThanOrEqual(8_294_400);
        expect(Math.max(w, h)).toBeLessThanOrEqual(3840);
      }
    }
    expect(openAISize('1:1', '1K')).toBe('1024x1024');
  });

  it('maps the retired gpt-image-1 id to the current default', () => {
    expect(resolveModel('gpt-image-1').id).toBe('gpt-image-2.6-sunburst');
  });

  it('maps HTTP errors', async () => {
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 403 }));
    const err = (await new OpenAIAdapter()
      .generate({ model: resolveModel('gpt-image-2.6-sunburst'), apiKey: 'k', prompt: 'p', imageBytes: new Uint8Array([1]) })
      .catch((e: unknown) => e)) as ProviderAdapterError;
    expect(err.statusCode).toBe(401);
    expect(err.retryable).toBe(false);

    fetchMock.mockResolvedValueOnce(new Response('busy', { status: 503 }));
    const err2 = (await new OpenAIAdapter()
      .generate({ model: resolveModel('gpt-image-2.6-sunburst'), apiKey: 'k', prompt: 'p', imageBytes: new Uint8Array([1]) })
      .catch((e: unknown) => e)) as ProviderAdapterError;
    expect(err2.statusCode).toBe(502);
    expect(err2.retryable).toBe(true);
  });
});

describe('BFLAdapter', () => {
  it('submits, polls and downloads', async () => {
    const fakeJpeg = new TextEncoder().encode('fake-bfl-jpeg');
    fetchMock
      .mockResolvedValueOnce(json({ polling_url: 'https://api.bfl.ai/v1/get_result?id=123' }))
      .mockResolvedValueOnce(json({ status: 'Ready', result: { sample: 'https://cdn.bfl.ai/output.jpg' } }))
      .mockResolvedValueOnce(new Response(fakeJpeg, { headers: { 'content-type': 'image/jpeg' } }));
    const result = await new BFLAdapter().generate({
      model: resolveModel('flux-2-pro'),
      apiKey: 'test-bfl-key',
      prompt: 'studio shot',
      imageBytes: new TextEncoder().encode('input'),
      aspectRatio: '1:1',
    });
    expect(result.provider).toBe('bfl');
    expect(Buffer.from(result.assets[0]!.data)).toEqual(Buffer.from(fakeJpeg));
    expect(result.assets[0]!.mimeType).toBe('image/jpeg');

    const submitBody = bodyOf(fetchMock.mock.calls[0]!);
    expect(submitBody.aspect_ratio).toBeUndefined();
    expect(submitBody.width).toBe(1008);
    expect(submitBody.height).toBe(1008);
    expect(submitBody.input_image).toBe(b64('input'));
    const dlInit = fetchMock.mock.calls[2]![1] as { headers?: unknown } | undefined;
    expect(dlInit?.headers).toBeUndefined(); // no x-key on delivery download
  });

  it('sends FLUX 3.1 images array, ratio and resolution', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ polling_url: 'https://x/poll' }))
      .mockResolvedValueOnce(json({ status: 'Ready', result: { sample: 'https://cdn.bfl.ai/o.png' } }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/png' } }));
    await new BFLAdapter().generate({
      model: resolveModel('flux-3.1-image'),
      apiKey: 'k',
      prompt: 'p',
      imageBytes: new TextEncoder().encode('input'),
      aspectRatio: '4:5',
      resolution: '2K',
      options: { mode: 'fast', grounding: 'auto' },
    });
    const body = bodyOf(fetchMock.mock.calls[0]!);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/v1/flux-3.1-image');
    expect(body.images).toEqual([b64('input')]);
    expect(body.aspect_ratio).toBe('4:5');
    expect(body.resolution).toBe('2k');
    expect(body.mode).toBe('fast');
    expect(body.grounding).toBe('auto');
  });

  it('fails on moderated status', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ polling_url: 'https://x/poll' }))
      .mockResolvedValueOnce(json({ status: 'Request Moderated' }));
    await expect(
      new BFLAdapter().generate({
        model: resolveModel('flux-2-pro'),
        apiKey: 'k',
        prompt: 'p',
        imageBytes: new Uint8Array([1]),
      }),
    ).rejects.toThrow(/Request Moderated/);
  });
});

describe('xAI, ByteDance and fal adapters', () => {
  const base = { apiKey: 'k', prompt: 'p', imageBytes: new TextEncoder().encode('in'), mimeType: 'image/png' };

  it('sends an xAI edit and decodes base64', async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [{ b64_json: b64('img') }] }));
    const result = await new XAIAdapter().generate({ ...base, model: resolveModel('grok-imagine-image-2'), aspectRatio: '4:5' });
    expect(Buffer.from(result.assets[0]!.data).toString()).toBe('img');
    const [url, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string> }];
    expect(url).toBe('https://api.x.ai/v1/images/edits');
    expect(init.headers.Authorization).toBe('Bearer k');
    const body = bodyOf(fetchMock.mock.calls[0]!);
    expect(body.model).toBe('grok-imagine-image-2.0');
    expect(body.aspect_ratio).toBe('4:5');
    expect((body.image as { url: string }).url.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('maps xAI errors', async () => {
    fetchMock.mockResolvedValueOnce(new Response('no', { status: 401 }));
    const err = (await new XAIAdapter().generate({ ...base, model: resolveModel('grok-imagine-image-2') }).catch((e: unknown) => e)) as ProviderAdapterError;
    expect(err.statusCode).toBe(401);
  });

  it('sends a Seedream request and decodes base64', async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [{ b64_json: b64('seed') }] }));
    const result = await new ByteDanceAdapter().generate({
      ...base,
      model: resolveModel('seedream-5.5'),
      aspectRatio: '1:1',
      resolution: '2K',
      transparentBackground: true,
      referenceImages: [{ data: new Uint8Array([1]), mimeType: 'image/png' }],
    });
    expect(Buffer.from(result.assets[0]!.data).toString()).toBe('seed');
    const body = bodyOf(fetchMock.mock.calls[0]!);
    expect(body.model).toBe('dola-seedream-5-5-261028');
    expect(body.size).toBe('2048x2048');
    expect(body.background).toBe('transparent');
    expect(Array.isArray(body.image)).toBe(true);
  });

  it('computes valid Seedream sizes', () => {
    for (const ratio of ['1:1', '4:5', '9:16', '16:9', '21:9']) {
      const [w, h] = seedreamSize(ratio, '2K').split('x').map(Number) as [number, number];
      expect(w * h).toBeGreaterThanOrEqual(921_600);
      expect(w * h).toBeLessThanOrEqual(8_294_400);
    }
  });

  it('runs the fal queue flow and downloads the result', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ request_id: 'r', status_url: 'https://queue.fal.run/s', response_url: 'https://queue.fal.run/r' }))
      .mockResolvedValueOnce(json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(json({ images: [{ url: 'https://v3.fal.media/out.png' }] }))
      .mockResolvedValueOnce(new Response(new Uint8Array([9, 9]), { headers: { 'content-type': 'image/png' } }));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const promise = new FalAdapter().generate({ ...base, model: resolveModel('fal-mai-image-2.7') });
    await settleWithTimers(promise);
    const result = await promise;
    vi.useRealTimers();
    expect(Array.from(result.assets[0]!.data)).toEqual([9, 9]);
    const [url, init] = fetchMock.mock.calls[0] as [string, { headers: Record<string, string> }];
    expect(url).toBe('https://queue.fal.run/microsoft/mai-image-2.7/edit');
    expect(init.headers.Authorization).toBe('Key k');
  });

  it('refuses unsafe provider image URLs', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ status_url: 'https://queue.fal.run/s', response_url: 'https://queue.fal.run/r' }))
      .mockResolvedValueOnce(json({ status: 'COMPLETED' }))
      .mockResolvedValueOnce(json({ images: [{ url: 'http://169.254.169.254/latest' }] }));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const promise = new FalAdapter().generate({ ...base, model: resolveModel('fal-flux-3.1') }).catch((e: unknown) => e);
    await settleWithTimers(promise);
    const err = await promise;
    vi.useRealTimers();
    expect(err).toBeInstanceOf(Error);
  });
});

describe('model options', () => {
  it('keeps declared, valid options and drops unknown keys', () => {
    const model = resolveModel('gpt-image-2.5-sunburst');
    expect(sanitizeModelOptions(model, JSON.stringify({ quality: 'xhigh', output_format: 'webp', bogus: 1 }))).toEqual({
      quality: 'xhigh',
      output_format: 'webp',
    });
    expect(sanitizeModelOptions(model, '')).toEqual({});
  });

  it('rejects invalid values and undeclared options per model', () => {
    const model = resolveModel('gpt-image-2.6-sunburst');
    expect(() => sanitizeModelOptions(model, { quality: 'ultra' })).toThrow(ModelOptionsError);
    // xhigh and max are unverified on 2.6, so only 2.5 offers them
    expect(() => sanitizeModelOptions(model, { quality: 'xhigh' })).toThrow(ModelOptionsError);
    expect(() => sanitizeModelOptions(model, 'not json')).toThrow(ModelOptionsError);
    // complexity exists only on 2.6
    expect(sanitizeModelOptions(resolveModel('gpt-image-2.5-flare'), { complexity: 'high' })).toEqual({});
  });

  it('passes OpenAI options through to the request', async () => {
    fetchMock.mockImplementation(async () => json({ data: [{ b64_json: b64(new Uint8Array([1])) }] }));
    const result = await new OpenAIAdapter().generate({
      model: resolveModel('gpt-image-2.6-flare'),
      apiKey: 'k',
      prompt: 'p',
      imageBytes: new Uint8Array([1]),
      options: { quality: 'high', output_format: 'jpeg', moderation: 'low', complexity: 'medium' },
    });
    const body = JSON.parse((fetchMock.mock.calls.at(-1)![1] as { body: string }).body) as Record<string, unknown>;
    expect(body).toMatchObject({ quality: 'high', output_format: 'jpeg', moderation: 'low', complexity: 'medium' });
    expect(result.assets[0]!.mimeType).toBe('image/jpeg');
  });
});

describe('fal per-model request bodies', () => {
  const imgs = ['data:a', 'data:b'];
  const req = (id: string, extra = {}) => ({ model: resolveModel(id), apiKey: 'k', prompt: 'p', aspectRatio: '4:5', resolution: '2K', ...extra });
  it('uses the right fields per family', async () => {
    const { buildFalBody } = await import('../../server/adapters/fal');
    expect(buildFalBody(req('fal-ideogram-4.6'), imgs)).toMatchObject({ image_url: 'data:a', reference_image_urls: ['data:b'], quality: 'medium' });
    expect(buildFalBody(req('fal-luma-uni-1'), imgs)).toMatchObject({ image_url: 'data:a', reference_image_urls: ['data:b'] });
    expect(buildFalBody(req('fal-flux-3.1'), imgs)).toMatchObject({ image_urls: imgs, aspect_ratio: '4:5', resolution: '2k' });
    expect(buildFalBody(req('fal-kling-4'), imgs)).toMatchObject({ resolution: '2K', aspect_ratio: '4:5' });
    expect(buildFalBody(req('fal-mai-image-2.7'), imgs)).toMatchObject({ image_urls: imgs, resolution: '2K' });
  });
});

describe('direct Ideogram, Luma and Kling adapters', () => {
  const base = { apiKey: 'k', prompt: 'p', imageBytes: new TextEncoder().encode('in'), mimeType: 'image/png' };

  it('sends an Ideogram multipart edit and downloads the result', async () => {
    const { IdeogramAdapter } = await import('../../server/adapters/ideogram');
    fetchMock
      .mockResolvedValueOnce(json({ data: [{ url: 'https://ideogram.ai/out.png', is_image_safe: true }] }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } }));
    const result = await new IdeogramAdapter().generate({ ...base, model: resolveModel('ideogram-4.6-edit'), options: { quality: 'high' } });
    const [url, init] = fetchMock.mock.calls[0]! as [string, { headers: Record<string, string>; body: FormData }];
    expect(url).toBe('https://api.ideogram.ai/v2/image/precise-edit/ideogram-4-6');
    expect(init.headers['Api-Key']).toBe('k');
    expect(init.body.get('quality')).toBe('high');
    expect(init.body.get('prompt')).toBe('p');
    expect(result.assets[0]!.data.length).toBe(2);
  });

  it('polls Luma until completed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { LumaAdapter } = await import('../../server/adapters/luma');
    fetchMock
      .mockResolvedValueOnce(json({ id: 'g1', state: 'queued' }))
      .mockResolvedValueOnce(json({ state: 'processing' }))
      .mockResolvedValueOnce(json({ state: 'completed', output: [{ url: 'https://cdn.luma.ai/o.png' }] }))
      .mockResolvedValueOnce(new Response(new Uint8Array([9]), { headers: { 'content-type': 'image/png' } }));
    const pending = new LumaAdapter().generate({ ...base, model: resolveModel('luma-uni-1') });
    await settleWithTimers(pending);
    const result = await pending;
    vi.useRealTimers();
    const body = bodyOf(fetchMock.mock.calls[0]!);
    expect(body.type).toBe('image_edit');
    expect(body.model).toBe('uni-1');
    expect(result.assets[0]!.data[0]).toBe(9);
  });

  it('submits and polls Kling', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { KlingAdapter } = await import('../../server/adapters/kling');
    fetchMock
      .mockResolvedValueOnce(json({ code: 0, data: { id: 't1', status: 'submitted' } }))
      .mockResolvedValueOnce(json({ data: [{ status: 'succeeded', outputs: [{ url: 'https://cdn.kling.ai/o.png' }] }] }))
      .mockResolvedValueOnce(new Response(new Uint8Array([7]), { headers: { 'content-type': 'image/png' } }));
    const pending = new KlingAdapter().generate({ ...base, model: resolveModel('kling-4'), resolution: '4K', aspectRatio: '4:3' });
    await settleWithTimers(pending);
    const result = await pending;
    vi.useRealTimers();
    const body = bodyOf(fetchMock.mock.calls[0]!) as { settings: Record<string, unknown>; contents: Array<Record<string, unknown>> };
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/image-generation/kling-4.0');
    expect(body.settings).toMatchObject({ resolution: '4k', aspect_ratio: '4:3', n: 1 });
    expect(body.contents[1]).toMatchObject({ type: 'refer_image', id: 'Image1', url: expect.any(String) });
    expect(body.contents[1]).not.toHaveProperty('base64');
    expect(result.assets[0]!.data[0]).toBe(7);
  });
});

describe('Seedream layer decomposition', () => {
  it('requests layers and returns them ordered by z_index', async () => {
    const png = async (color: string) =>
      (await sharp({ create: { width: 8, height: 8, channels: 4, background: color } }).png().toBuffer()).toString('base64');
    fetchMock.mockResolvedValueOnce(
      json({ data: [{ b64_json: await png('#ff0000'), z_index: 1, name: 'Product' }, { b64_json: await png('#ffffff'), z_index: 0, name: 'Background' }] }),
    );
    const { ByteDanceAdapter } = await import('../../server/adapters/bytedance');
    const result = await new ByteDanceAdapter().decomposeLayers({
      model: resolveModel('seedream-5.5'),
      apiKey: 'k',
      imageBytes: new TextEncoder().encode('in'),
      targetLayers: 5,
    });
    const body = bodyOf(fetchMock.mock.calls[0]!);
    expect(body.layer_decomposition).toBe(true);
    expect(body.layer_decomposition_options).toEqual({ max_images: 5 });
    expect(body.background).toBeUndefined();
    expect(result.layers.map((l) => l.name)).toEqual(['Background', 'Product']);
    expect(result.canvasWidth).toBe(8);
    expect(result.alignmentGuaranteed).toBe(false);
  });
});

describe('endpoint providers (Foundry and Qwen)', () => {
  it('validates, packs and unpacks endpoints', async () => {
    const { validateEndpoint, packCredential, unpackCredential } = await import('../../server/adapters/endpoint');
    expect(validateEndpoint('foundry', 'https://res.services.ai.azure.com/')).toBe('https://res.services.ai.azure.com');
    expect(() => validateEndpoint('foundry', 'https://evil.example.com')).toThrow(/must end with/);
    expect(() => validateEndpoint('foundry', 'http://res.services.ai.azure.com')).toThrow();
    expect(() => validateEndpoint('foundry', 'https://res.services.ai.azure.com.evil.com')).toThrow();
    expect(() => validateEndpoint('qwen', 'https://ws.ap-southeast-1.maas.aliyuncs.com')).not.toThrow();
    expect(() => validateEndpoint('qwen', 'https://169.254.169.254')).toThrow();
    expect(unpackCredential(packCredential('https://a.maas.aliyuncs.com', 'sk-1'))).toEqual({ endpoint: 'https://a.maas.aliyuncs.com', key: 'sk-1' });
    expect(unpackCredential('plain')).toEqual({ endpoint: null, key: 'plain' });
  });

  it('sends a Foundry multipart edit with the api-key header', async () => {
    const { FoundryAdapter } = await import('../../server/adapters/foundry');
    fetchMock.mockResolvedValueOnce(json({ data: [{ b64_json: b64('img') }] }));
    const result = await new FoundryAdapter().generate({
      model: resolveModel('mai-image-2.7-foundry'),
      apiKey: 'https://res.services.ai.azure.com\nsecret',
      prompt: 'p',
      imageBytes: new TextEncoder().encode('in'),
    });
    const [url, init] = fetchMock.mock.calls[0]! as [string, { headers: Record<string, string>; body: FormData }];
    expect(url).toBe('https://res.services.ai.azure.com/mai/v1/images/edits');
    expect(init.headers['api-key']).toBe('secret');
    expect(init.body.get('model')).toBe('MAI-Image-2.7');
    expect(Buffer.from(result.assets[0]!.data).toString()).toBe('img');
  });

  it('refuses Foundry without an endpoint', async () => {
    const { FoundryAdapter } = await import('../../server/adapters/foundry');
    await expect(new FoundryAdapter().generate({ model: resolveModel('mai-image-2.7-foundry'), apiKey: 'secret', prompt: 'p', imageBytes: new Uint8Array([1]) })).rejects.toThrow(/endpoint/);
  });

  it('sends a Qwen edit and downloads the output URL', async () => {
    const { QwenAdapter } = await import('../../server/adapters/qwen');
    fetchMock
      .mockResolvedValueOnce(json({ output: { choices: [{ message: { content: [{ image: 'https://dashscope.oss.aliyuncs.com/o.png' }] } }] } }))
      .mockResolvedValueOnce(new Response(new Uint8Array([4]), { headers: { 'content-type': 'image/png' } }));
    const result = await new QwenAdapter().generate({
      model: resolveModel('qwen-image-2.0'),
      apiKey: 'https://ws.ap-southeast-1.maas.aliyuncs.com\nsk',
      prompt: 'p',
      imageBytes: new TextEncoder().encode('in'),
    });
    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://ws.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation');
    const body = bodyOf(fetchMock.mock.calls[0]!) as { input: { messages: Array<{ content: unknown[] }> } };
    expect(body.input.messages[0]!.content).toHaveLength(2);
    expect(result.assets[0]!.data[0]).toBe(4);
  });
});

describe('downloadImage hardening', () => {
  it('flags private addresses', async () => {
    const { isPrivateAddress } = await import('../../server/adapters/http');
    for (const bad of ['10.1.2.3', '127.0.0.1', '169.254.169.254', '172.20.0.1', '192.168.1.1', '100.64.0.1', '::1', 'fd00::1', '::ffff:10.0.0.1']) {
      expect(isPrivateAddress(bad), bad).toBe(true);
    }
    for (const ok of ['93.184.216.34', '8.8.8.8', '2606:4700::1111']) expect(isPrivateAddress(ok), ok).toBe(false);
  });

  it('refuses a public name that resolves to a private address', async () => {
    const { downloadImage } = await import('../../server/adapters/http');
    await expect(downloadImage('https://sneaky.example.com/a.png')).rejects.toThrow(/non-public/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stops streaming once the byte limit is crossed', async () => {
    const { downloadImage } = await import('../../server/adapters/http');
    const chunk = new Uint8Array(8 * 1024 * 1024);
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1;
        controller.enqueue(chunk);
        if (sent > 20) controller.close();
      },
    });
    fetchMock.mockResolvedValueOnce(new Response(body, { headers: { 'content-type': 'image/png' } }));
    await expect(downloadImage('https://cdn.example.com/huge.png')).rejects.toThrow(/too large/);
    expect(sent).toBeLessThan(10);
  });
});

describe('Ideogram oversized sources', () => {
  it('scales a source above 4,194,304 pixels before sending', async () => {
    const { IdeogramAdapter } = await import('../../server/adapters/ideogram');
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#888' } }).png().toBuffer();
    fetchMock
      .mockResolvedValueOnce(json({ data: [{ url: 'https://ideogram.ai/o.png' }] }))
      .mockResolvedValueOnce(new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/png' } }));
    await new IdeogramAdapter().generate({ model: resolveModel('ideogram-4.6-edit'), apiKey: 'k', prompt: 'p', imageBytes: new Uint8Array(big), mimeType: 'image/png' });
    const form = (fetchMock.mock.calls[0]![1] as { body: FormData }).body;
    const sent = form.get('image') as Blob;
    const meta = await sharp(Buffer.from(await sent.arrayBuffer())).metadata();
    expect((meta.width ?? 0) * (meta.height ?? 0)).toBeLessThanOrEqual(4_194_304);
  });
});
