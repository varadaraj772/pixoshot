// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { GeminiAdapter, resolveModel } from '@/server/adapters';
import { auditMarketplaceImage } from '@/server/pipeline';
import { estimateImageCostUsd } from '@/server/pricing';

const PNG_B64 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

function mockInteraction() {
  const fetchMock = vi.fn(async () =>
    new Response(
      JSON.stringify({ id: 'int_1', steps: [{ type: 'model_output', content: [{ type: 'image', mime_type: 'image/png', data: PNG_B64.toString('base64') }] }] }),
      { status: 200 }
    )
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('Nano Banana 3 Interactions request shapes', () => {
  it('routes single-turn generation through the Interactions API with the revision header', async () => {
    const fetchMock = mockInteraction();
    await new GeminiAdapter().generate({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      prompt: 'p',
      imageBytes: PNG_B64,
      mimeType: 'image/png',
      thinkingLevel: 'high',
      grounding: true,
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/v1beta/interactions');
    expect((init.headers as Record<string, string>)['Api-Revision']).toBe('2026-05-20');
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe('gemini-nano-banana-3');
    expect(body.store).toBe(false);
    expect(body.generation_config).toEqual({ thinking_level: 'high' });
    expect(body.tools).toEqual([{ type: 'google_search', search_types: ['web_search'] }]);
  });

  it('sends mask annotations as an array of image_metadata objects', async () => {
    const fetchMock = mockInteraction();
    const base = await sharp({ create: { width: 600, height: 600, channels: 3, background: '#888' } }).png().toBuffer();
    const mask = await sharp({ create: { width: 600, height: 600, channels: 3, background: '#fff' } }).png().toBuffer();
    await new GeminiAdapter().generate({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      prompt: 'edit',
      imageBytes: base,
      maskBytes: mask,
      maskMode: 'binary',
      multiTurn: true,
    });
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    const images = body.input.filter((i: { type: string }) => i.type === 'image');
    expect(images[0].annotations).toEqual([{ type: 'image_metadata', reference_type: 'base_image' }]);
    expect(images[1].annotations).toEqual([{ type: 'image_metadata', reference_type: 'mask' }]);
    expect(body.store).toBe(true);
  });

  it('upscales with the documented task and no aspect ratio', async () => {
    const fetchMock = mockInteraction();
    const result = await new GeminiAdapter().upscale({
      model: resolveModel('nano-banana-3'),
      apiKey: 'k',
      images: [{ data: PNG_B64, mimeType: 'image/png' }],
      target: '8K',
    });
    expect(result.assets).toHaveLength(1);
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(body.generation_config.image_config).toEqual({ task: 'upscale', image_size: '8K' });
    expect(body.response_format.aspect_ratio).toBeUndefined();
    expect(body.tools).toBeUndefined();
  });

  it('exposes 8K, 14 aspect ratios and upscale on the registry entry', () => {
    const model = resolveModel('nano-banana-3');
    expect(model.supported_resolutions).toContain('8K');
    expect(model.supported_aspect_ratios).toHaveLength(14);
    expect(model.supports_upscale).toBe(true);
  });
});

describe('pricing and QA', () => {
  it('estimates cost from the published per-image prices', () => {
    expect(estimateImageCostUsd('nano-banana-3', '2K', 2)).toBe(0.1008);
    expect(estimateImageCostUsd('unknown', '1K')).toBeNull();
  });

  it('passes a compliant Amazon main image and fails an off-white one', async () => {
    const product = await sharp({ create: { width: 1700, height: 1700, channels: 3, background: '#223' } }).png().toBuffer();
    const good = await sharp({ create: { width: 2000, height: 2000, channels: 3, background: '#fff' } })
      .composite([{ input: product, left: 150, top: 150 }])
      .jpeg({ quality: 90 })
      .toBuffer();
    const goodReport = await auditMarketplaceImage(good, 'amazon_main');
    expect(goodReport?.passed).toBe(true);

    const bad = await sharp({ create: { width: 2000, height: 2000, channels: 3, background: '#f2f2f2' } })
      .composite([{ input: product, left: 150, top: 150 }])
      .jpeg({ quality: 90 })
      .toBuffer();
    const badReport = await auditMarketplaceImage(bad, 'amazon_main');
    expect(badReport?.passed).toBe(false);
    expect(badReport?.checks.find((c) => c.id === 'pure_white_border')?.passed).toBe(false);
  });
});
