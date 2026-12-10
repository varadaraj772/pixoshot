/** Google Gemini / Nano Banana provider adapter (single-turn generateContent and Interactions API) over REST. */
import { sanitizeSvg } from '../svg/sanitize';
import { b64decode, b64encode, errorMessage, isTimeoutError } from './http';
import {
  BINARY_MASK_MAX_PIXELS,
  loadImageSize,
  parseLayerImage,
  validateBaseAndBinaryMask,
} from './imageUtils';
import {
  ModelAdapter,
  ProviderAdapterError,
  type DecomposedLayer,
  type DecompositionRequest,
  type DecompositionResult,
  type GenerationRequest,
  type GenerationResult,
  type SvgLayeringRequest,
  type SvgLayeringResult,
  type SvgSanitizer,
  UpscaleRequest,
  UpscaleResult,
} from './types';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
/** Interactions API revision the request shapes below were written against. */
const INTERACTIONS_API_REVISION = '2026-05-20';
const DEFAULT_TIMEOUT_MS = 180_000;
const SVG_TIMEOUT_MS = 300_000;

type Rec = Record<string, unknown>;

let svgSanitizer: SvgSanitizer = (raw) => sanitizeSvg(raw);

/** Override the SVG sanitizer (defaults to server/svg sanitizeSvg); pass null to restore the default. */
export function setSvgSanitizer(fn: SvgSanitizer | null): void {
  svgSanitizer = fn ?? ((raw) => sanitizeSvg(raw));
}

const gerr = (message: string, statusCode: number): ProviderAdapterError =>
  new ProviderAdapterError(message, { provider: 'gemini', statusCode });

function validateReferenceCount(request: GenerationRequest): void {
  const total = (request.imageBytes && request.imageBytes.length ? 1 : 0) + (request.referenceImages?.length ?? 0);
  const max = request.model.max_reference_images;
  if (max !== null && max !== undefined && total > max) {
    throw gerr(
      `Model '${request.model.id}' supports at most ${max} reference images, got ${total}.`,
      400,
    );
  }
}

export function normalizeGeminiError(message: string): ProviderAdapterError {
  const lower = message.toLowerCase();
  if (
    lower.includes('interaction') &&
    ['not found', 'expired', '404', 'does not exist', 'invalid'].some((t) => lower.includes(t))
  ) {
    return new ProviderAdapterError(
      `Gemini interaction expired or not found: ${message.slice(0, 280)}`,
      { provider: 'gemini', statusCode: 410, interactionExpired: true },
    );
  }
  if (
    lower.includes('api key') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('401')
  ) {
    return gerr(`Gemini authentication or billing error: ${message.slice(0, 280)}`, 401);
  }
  if (lower.includes('429') || lower.includes('resource_exhausted')) {
    return new ProviderAdapterError(`Gemini rate limit or quota exceeded: ${message.slice(0, 280)}`, {
      provider: 'gemini',
      statusCode: 429,
      retryable: true,
    });
  }
  return gerr(`Gemini generation failed: ${message.slice(0, 280)}`, 502);
}

async function postJson(path: string, apiKey: string, body: unknown, timeoutMs: number): Promise<Rec> {
  try {
    const response = await fetch(`${API_BASE}/${path}`, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
        ...(path.startsWith('interactions') ? { 'Api-Revision': INTERACTIONS_API_REVISION } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw normalizeGeminiError(`${response.status} ${text}`);
    }
    return (await response.json()) as Rec;
  } catch (err) {
    if (err instanceof ProviderAdapterError) throw err;
    if (isTimeoutError(err)) throw gerr('Gemini generation failed: request timed out', 502);
    throw normalizeGeminiError(errorMessage(err));
  }
}

const asRec = (v: unknown): Rec | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : null);
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
/** Read a key in snake_case, falling back to camelCase. */
const pick = (r: Rec, snake: string): unknown => {
  if (snake in r) return r[snake];
  const camel = snake.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase());
  return r[camel];
};
const decode = (raw: unknown): Uint8Array =>
  raw instanceof Uint8Array ? raw : b64decode(String(raw));

interface ImageOut {
  bytes: Uint8Array;
  mime: string;
  name: string | null;
  offsetX: number | null;
  offsetY: number | null;
}

function toImageOut(r: Rec): ImageOut | null {
  const data = r.data;
  if (!data) return null;
  return {
    bytes: decode(data),
    mime: str(pick(r, 'mime_type')) ?? 'image/png',
    name: str(r.name),
    offsetX: num(pick(r, 'offset_x')),
    offsetY: num(pick(r, 'offset_y')),
  };
}

function isThought(item: unknown): boolean {
  const r = asRec(item);
  if (!r) return false;
  return Boolean(r.thought) || r.type === 'thought';
}

/**
 * All image payloads in an Interactions step. The raw REST shape is
 * `steps[] -> { type: 'model_output', content: [{ type: 'image', data }] }`; SDK
 * convenience fields (`output_image`, `image`) are also accepted.
 */
const stepImages = (step: unknown): Rec[] => {
  const r = asRec(step);
  if (!r || isThought(r)) return [];
  const found: Rec[] = [];
  const direct = asRec(pick(r, 'output_image')) ?? asRec(r.image);
  if (direct) found.push(direct);
  for (const item of asArr(r.content)) {
    const c = asRec(item);
    if (c && !isThought(c) && (c.type === 'image' || c.data) && (c.data || c.text)) found.push(c);
  }
  return found;
};

function extractGenerateContentImage(result: Rec): { bytes: Uint8Array; mime: string } | null {
  const scan = (parts: unknown[]): { bytes: Uint8Array; mime: string } | null => {
    for (const part of parts) {
      const inline = asRec(pick(asRec(part) ?? {}, 'inline_data'));
      if (inline && inline.data) {
        return { bytes: decode(inline.data), mime: str(pick(inline, 'mime_type')) ?? 'image/png' };
      }
    }
    return null;
  };
  for (const candidate of asArr(result.candidates)) {
    const hit = scan(asArr(asRec(asRec(candidate)?.content)?.parts));
    if (hit) return hit;
  }
  return scan(asArr(result.parts));
}

async function generateSingleTurn(request: GenerationRequest): Promise<{ bytes: Uint8Array; mime: string }> {
  validateReferenceCount(request);
  const parts: Rec[] = [{ text: request.prompt }];
  if (request.imageBytes && request.imageBytes.length) {
    parts.push({
      inline_data: { mime_type: request.mimeType || 'image/jpeg', data: b64encode(request.imageBytes) },
    });
  }
  for (const ref of request.referenceImages ?? []) {
    parts.push({ inline_data: { mime_type: ref.mimeType || 'image/jpeg', data: b64encode(ref.data) } });
  }

  const generationConfig: Rec = {
    responseModalities: ['TEXT', 'IMAGE'],
    imageConfig: { aspectRatio: request.aspectRatio ?? '1:1', imageSize: request.resolution ?? '1K' },
  };
  if (request.outputMimeType && request.model.supports_transparency) {
    generationConfig.responseMimeType = request.outputMimeType;
  }

  const result = await postJson(
    `models/${encodeURIComponent(request.model.api_model_id)}:generateContent`,
    request.apiKey,
    { contents: [{ role: 'user', parts }], generationConfig },
    DEFAULT_TIMEOUT_MS,
  );
  const hit = extractGenerateContentImage(result);
  if (!hit) throw gerr('Gemini did not return an image', 502);
  return hit;
}

function extractInteractionImage(interaction: Rec): { bytes: Uint8Array; mime: string } {
  const output = asRec(pick(interaction, 'output_image'));
  if (output && output.data) {
    return { bytes: decode(output.data), mime: str(pick(output, 'mime_type')) ?? 'image/png' };
  }
  for (const step of asArr(interaction.steps)) {
    for (const img of stepImages(step)) {
      if (img.data) return { bytes: decode(img.data), mime: str(pick(img, 'mime_type')) ?? 'image/png' };
    }
  }
  for (const out of asArr(interaction.outputs)) {
    const r = asRec(out);
    if (r && r.type === 'image' && r.data) {
      return { bytes: decode(r.data), mime: str(pick(r, 'mime_type')) ?? 'image/png' };
    }
  }
  throw gerr('Gemini Interactions API did not return an image', 502);
}

const imageItem = (bytes: Uint8Array, mime: string, extra: Rec = {}): Rec => ({
  type: 'image',
  mime_type: mime,
  data: b64encode(bytes),
  ...extra,
});

async function createInteraction(
  apiKey: string,
  body: Rec,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Rec> {
  return postJson('interactions', apiKey, body, timeoutMs);
}

async function generateInteraction(
  request: GenerationRequest,
): Promise<{ bytes: Uint8Array; mime: string; interactionId: string | null; outputText: string | null }> {
  if (!request.model.supports_multi_turn) {
    throw gerr(`Model '${request.model.id}' does not support multi-turn Interactions API.`, 400);
  }
  if (request.transparentBackground && !request.model.supports_transparency) {
    throw gerr(
      `Model '${request.model.id}' does not support native transparent background generation.`,
      400,
    );
  }
  validateReferenceCount(request);

  const refs = (request.referenceImages ?? []).map((ref) =>
    imageItem(ref.data, ref.mimeType || 'image/jpeg'),
  );
  const resolution = request.resolution ?? '1K';
  let input: Rec[];

  if (request.maskMode === 'binary') {
    if (!request.model.supports_binary_mask) {
      throw gerr(`Model '${request.model.id}' does not support binary mask editing.`, 400);
    }
    if (!request.imageBytes?.length || !request.maskBytes?.length) {
      throw gerr('Binary mask editing requires both a base image and a lossless PNG mask.', 400);
    }
    if (request.model.max_mask_resolution === '2K' && (resolution === '4K' || resolution === '8K')) {
      throw gerr(
        `Binary mask editing on '${request.model.id}' supports up to 2K resolution (~4.2 MP); requested '${resolution}'.`,
        400,
      );
    }
    const maxPixels = request.model.max_mask_pixels || BINARY_MASK_MAX_PIXELS;
    let normalized;
    try {
      normalized = await validateBaseAndBinaryMask(request.imageBytes, request.maskBytes, maxPixels);
    } catch (err) {
      throw gerr(errorMessage(err), 400);
    }
    input = [
      { type: 'text', text: request.prompt },
      imageItem(normalized.base, 'image/png', {
        annotations: [{ type: 'image_metadata', reference_type: 'base_image' }],
      }),
      imageItem(normalized.mask, 'image/png', {
        annotations: [{ type: 'image_metadata', reference_type: 'mask' }],
      }),
      ...refs,
    ];
  } else if (request.maskMode === 'visual_annotation') {
    if (!request.model.supports_soft_mask) {
      throw gerr(`Model '${request.model.id}' does not support visual-annotation editing.`, 400);
    }
    if (!request.maskBytes?.length) {
      throw gerr('Visual-annotation editing requires an annotated image.', 400);
    }
    input = [
      { type: 'text', text: request.prompt },
      imageItem(request.maskBytes, 'image/png'),
      ...refs,
    ];
  } else if (request.maskMode) {
    throw gerr(
      `Unsupported mask_mode '${String(request.maskMode)}'. Expected 'binary' or 'visual_annotation'.`,
      400,
    );
  } else {
    input = [{ type: 'text', text: request.prompt }];
    if (request.imageBytes?.length) {
      input.push(imageItem(request.imageBytes, request.mimeType || 'image/jpeg'));
    }
    input.push(...refs);
  }

  const responseFormat: Rec = {
    type: 'image',
    mime_type: request.transparentBackground ? 'image/png' : request.outputMimeType || 'image/png',
    aspect_ratio: request.aspectRatio ?? '1:1',
    image_size: resolution,
  };
  if (request.transparentBackground) responseFormat.background = 'transparent';

  const multiTurn = Boolean(request.multiTurn || request.previousInteractionId);
  const body: Rec = {
    model: request.model.api_model_id,
    input,
    response_format: responseFormat,
    store: multiTurn,
  };
  if (request.previousInteractionId) body.previous_interaction_id = request.previousInteractionId;
  if (request.thinkingLevel) body.generation_config = { thinking_level: request.thinkingLevel };
  if (request.grounding) body.tools = [{ type: 'google_search', search_types: ['web_search'] }];

  const interaction = await createInteraction(request.apiKey, body);
  const { bytes, mime } = extractInteractionImage(interaction);
  return {
    bytes,
    mime,
    interactionId: str(interaction.id),
    outputText: str(pick(interaction, 'output_text')),
  };
}

function extractInteractionImages(interaction: Rec): ImageOut[] {
  const results: ImageOut[] = [];

  for (const out of asArr(interaction.outputs)) {
    if (isThought(out)) continue;
    const r = asRec(out);
    if (r && r.type === 'image') {
      const img = toImageOut(r);
      if (img) results.push(img);
    }
  }
  if (results.length) return results;

  for (const step of asArr(interaction.steps)) {
    for (const img of stepImages(step)) {
      const parsed = toImageOut(img);
      if (parsed) results.push(parsed);
    }
  }
  if (results.length) return results;

  const output = asRec(pick(interaction, 'output_image'));
  const parsed = output ? toImageOut(output) : null;
  if (parsed) results.push(parsed);

  if (!results.length) throw gerr('Gemini Interactions API did not return any image layers', 502);
  return results;
}

function buildDecompositionPrompt(request: DecompositionRequest): string {
  const layerHint = request.targetLayers
    ? `into ${request.targetLayers} separate full-canvas registered layers`
    : 'into separate full-canvas registered layers';
  const base =
    `Decompose this image ${layerHint} in back-to-front order at the exact original canvas ` +
    'dimensions, coordinates, and scale: Layer 0 must be one opaque, clean, naturally inpainted ' +
    'background plate with foreground objects removed; each subsequent layer must isolate one ' +
    'distinct foreground object, prop, graphic, or text element on a transparent RGBA background ' +
    'for independent editing. Preserve original spatial positioning and appearance without ' +
    'unnecessary visual modifications, artificial borders, added shadows, or extra objects.';
  const extra = request.instructions?.trim();
  return extra ? `${base} Additional instructions: ${extra}` : base;
}

async function decomposeLayers(request: DecompositionRequest): Promise<DecompositionResult> {
  if (!request.model.supports_layer_decomposition) {
    throw gerr(`Model '${request.model.id}' does not support native layer decomposition.`, 400);
  }

  let origW: number;
  let origH: number;
  try {
    [origW, origH] = await loadImageSize(request.imageBytes);
  } catch (err) {
    throw gerr(`Invalid source image for layer decomposition: ${errorMessage(err)}`, 400);
  }

  const body: Rec = {
    model: request.model.api_model_id,
    input: [
      { type: 'text', text: buildDecompositionPrompt(request) },
      imageItem(request.imageBytes, request.mimeType || 'image/png'),
    ],
    // Leave response_format.background unset/auto so Layer 0 keeps its inpainted background plate.
    response_format: {
      type: 'image',
      mime_type: 'image/png',
      aspect_ratio: request.aspectRatio ?? '1:1',
      image_size: request.resolution ?? '2K',
    },
    generation_config: { thinking_level: request.thinkingLevel ?? 'high' },
    store: true,
  };
  if (request.previousInteractionId) body.previous_interaction_id = request.previousInteractionId;

  const interaction = await createInteraction(request.apiKey, body);
  const raw = extractInteractionImages(interaction);
  const layers: DecomposedLayer[] = [];
  const sizes: Array<[number, number]> = [];

  for (const [idx, item] of raw.entries()) {
    let parsed;
    try {
      parsed = await parseLayerImage(item.bytes);
    } catch (err) {
      throw gerr(`Malformed layer ${idx} returned by provider: ${errorMessage(err)}`, 502);
    }
    sizes.push([parsed.width, parsed.height]);
    layers.push({
      layerId: `layer_${idx}`,
      name: item.name || (idx === 0 ? 'Background' : `Layer ${idx}`),
      order: idx,
      data: parsed.png,
      mimeType: 'image/png',
      metadata: {
        width: parsed.width,
        height: parsed.height,
        hasAlpha: parsed.hasAlpha,
        offsetX: item.offsetX,
        offsetY: item.offsetY,
        alignmentMode: 'full_canvas_registered',
      },
    });
  }

  const [canvasW, canvasH] = sizes[0] ?? [origW, origH];
  const allMatch = sizes.every(([w, h]) => w === canvasW && h === canvasH);
  const hasAllOffsets = layers.every((l) => l.metadata.offsetX !== null && l.metadata.offsetY !== null);

  let alignmentGuaranteed: boolean;
  let alignmentNote: string;
  if (hasAllOffsets) {
    for (const l of layers) l.metadata.alignmentMode = 'explicit_offset';
    alignmentGuaranteed = true;
    alignmentNote = 'Provider supplied explicit pixel offset metadata for all layers.';
  } else if (allMatch) {
    for (const l of layers) {
      l.metadata.offsetX = l.metadata.offsetX ?? 0;
      l.metadata.offsetY = l.metadata.offsetY ?? 0;
      l.metadata.alignmentMode = 'full_canvas_registered';
    }
    alignmentGuaranteed = false;
    alignmentNote =
      `All ${layers.length} layers share matching canvas dimensions (${canvasW}x${canvasH}), ` +
      'but the provider did not supply explicit alignment metadata; pixel-perfect reconstruction ' +
      'is inferred rather than guaranteed.';
  } else {
    for (const l of layers) {
      if (l.metadata.width !== canvasW || l.metadata.height !== canvasH) {
        l.metadata.alignmentMode = 'unaligned_dimensions';
      }
    }
    alignmentGuaranteed = false;
    alignmentNote =
      'Returned layers have differing dimensions without explicit offset metadata; ' +
      'composition is not guaranteed to reconstruct pixel-perfectly.';
  }

  return {
    layers,
    provider: 'gemini',
    modelId: request.model.id,
    apiModelId: request.model.api_model_id,
    canvasWidth: canvasW,
    canvasHeight: canvasH,
    alignmentGuaranteed,
    alignmentNote,
    interactionId: str(interaction.id),
    outputText: str(pick(interaction, 'output_text')),
  };
}

function extractSvgAndPng(interaction: Rec): { svg: Uint8Array; png: Uint8Array | null } {
  let svg: Uint8Array | null = null;
  let png: Uint8Array | null = null;

  const decodePayload = (raw: unknown): Uint8Array => {
    if (raw instanceof Uint8Array) return raw;
    const text = String(raw);
    if (text.trimStart().startsWith('<')) return new TextEncoder().encode(text);
    return b64decode(text);
  };

  const inspect = (item: unknown): void => {
    const r = asRec(item);
    if (!r || isThought(r)) return;
    const mime = String(pick(r, 'mime_type') ?? '').toLowerCase().split(';')[0]!.trim();
    const raw = r.data || r.text;
    if (!raw) return;
    if (mime === 'image/svg+xml' && svg === null) svg = decodePayload(raw);
    else if (mime === 'image/png' && png === null) png = decodePayload(raw);
  };

  for (const out of asArr(interaction.outputs)) inspect(out);
  if (svg === null) {
    for (const step of asArr(interaction.steps)) {
      for (const img of stepImages(step)) inspect(img);
    }
  }
  if (svg === null) inspect(asRec(pick(interaction, 'output_image')));

  if (svg === null) {
    if (png !== null) {
      throw gerr('Gemini returned a PNG preview without an editable SVG (image/svg+xml) output.', 502);
    }
    throw gerr('Gemini Interactions API did not return an SVG (image/svg+xml) output.', 502);
  }
  return { svg, png };
}

async function generateSvgLayers(request: SvgLayeringRequest): Promise<SvgLayeringResult> {
  if (!request.model.supports_svg_layering) {
    throw gerr(`Model '${request.model.id}' does not support native editable SVG layering.`, 400);
  }
  const resolution = request.resolution ?? '2K';
  if (resolution !== '1K' && resolution !== '2K') {
    throw gerr(`SVG layering supports '1K' and '2K' resolutions; requested '${resolution}'.`, 400);
  }
  const hasImage = Boolean(request.imageBytes?.length);
  if (!hasImage && !request.prompt?.trim()) {
    throw gerr('SVG layering requires either a source image or a text prompt.', 400);
  }

  const promptParts: string[] = [];
  if (request.prompt?.trim()) {
    promptParts.push(request.prompt.trim());
  } else if (hasImage) {
    promptParts.push(
      'Convert this image into a clean, self-contained, editable layered SVG with named <g> layers and live <text> nodes.',
    );
  }
  if (request.instructions?.trim()) promptParts.push(request.instructions.trim());

  const input: Rec[] = [{ type: 'text', text: promptParts.join(' ') }];
  if (hasImage) {
    const srcMime = (request.mimeType || 'image/png').toLowerCase().split(';')[0]!.trim();
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(srcMime)) {
      throw gerr(
        `Unsupported source image MIME type '${srcMime}' for SVG layering. Expected PNG, JPEG, or WebP.`,
        400,
      );
    }
    input.push(imageItem(request.imageBytes!, srcMime));
  }

  // Single-turn only (store=false, no previous_interaction_id, no conflicting response_format).
  const interaction = await createInteraction(
    request.apiKey,
    {
      model: request.model.api_model_id,
      input,
      generation_config: {
        image_config: {
          task: 'svg_layering',
          image_size: resolution,
          aspect_ratio: request.aspectRatio ?? '1:1',
        },
      },
      store: false,
    },
    SVG_TIMEOUT_MS,
  );

  const { svg, png } = extractSvgAndPng(interaction);
  let sanitized;
  try {
    sanitized = await svgSanitizer(svg);
  } catch (err) {
    throw gerr(`Generated SVG failed security sanitization: ${errorMessage(err)}`, 502);
  }

  return {
    svgText: sanitized.svgText,
    pngPreviewBytes: png,
    provider: 'gemini',
    modelId: request.model.id,
    apiModelId: request.model.api_model_id,
    width: sanitized.width,
    height: sanitized.height,
    viewBox: sanitized.viewBox,
    layers: sanitized.layers.map((l) => ({ ...l })),
    warnings: sanitized.warnings,
    outputText: str(pick(interaction, 'output_text')),
  };
}

const UPSCALE_TARGETS = new Set(['2K', '4K', '8K']);

/**
 * Native Nano Banana 3 upscaling (`image_config.task = "upscale"`).
 * Image-only input (1 to 14 images), no aspect_ratio, no tools, no text.
 */
async function upscaleImages(request: UpscaleRequest): Promise<UpscaleResult> {
  if (!request.model.supports_upscale) {
    throw gerr(`Model '${request.model.id}' does not support native upscaling.`, 400);
  }
  if (!UPSCALE_TARGETS.has(request.target)) {
    throw gerr(`Unsupported upscale target '${request.target}'. Use 2K, 4K, or 8K.`, 400);
  }
  if (request.images.length < 1 || request.images.length > 14) {
    throw gerr('Upscaling accepts between 1 and 14 images.', 400);
  }

  const interaction = await createInteraction(request.apiKey, {
    model: request.model.api_model_id,
    input: request.images.map((img) => imageItem(img.data, img.mimeType || 'image/png')),
    response_format: { type: 'image', mime_type: request.outputMimeType || 'image/png' },
    generation_config: { image_config: { task: 'upscale', image_size: request.target } },
    store: false,
  });

  const images = extractInteractionImages(interaction);
  if (images.length === 0) throw gerr('Gemini upscale did not return an image', 502);
  return {
    assets: images.map((img) => ({ data: img.bytes, mimeType: img.mime })),
    provider: 'gemini',
    modelId: request.model.id,
    apiModelId: request.model.api_model_id,
  };
}

export class GeminiAdapter extends ModelAdapter {
  readonly provider = 'gemini' as const;

  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const base = {
      provider: this.provider,
      modelId: request.model.id,
      apiModelId: request.model.api_model_id,
    };
    // Nano Banana 3 is documented only on the Interactions API, so every request for
    // an Interactions-capable model (single- or multi-turn) goes through it.
    if (request.multiTurn || request.previousInteractionId || request.model.supports_multi_turn) {
      const out = await generateInteraction(request);
      return {
        assets: [{ data: out.bytes, mimeType: out.mime }],
        ...base,
        interactionId: out.interactionId,
        outputText: out.outputText,
      };
    }
    const out = await generateSingleTurn(request);
    return { assets: [{ data: out.bytes, mimeType: out.mime }], ...base };
  }

  override decomposeLayers(request: DecompositionRequest): Promise<DecompositionResult> {
    return decomposeLayers(request);
  }

  override generateSvgLayers(request: SvgLayeringRequest): Promise<SvgLayeringResult> {
    return generateSvgLayers(request);
  }

  override upscale(request: UpscaleRequest): Promise<UpscaleResult> {
    return upscaleImages(request);
  }
}
