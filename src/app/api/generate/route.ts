import { getOutputPreset } from '@/app/lib/presets';
import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import path from 'node:path';
import {
  DEFAULT_MODEL_ID,
  ModelOptionsError,
  ProviderAdapterError,
  getTargetDimensions,
  sanitizeModelOptions,
  type OptionValue,
} from '@/server/adapters';
import {
  HttpError,
  errorResponse,
  formFiles,
  formString,
  parseBool,
  readFormData,
  readImageUpload,
  resolveApiKey,
  type UploadedImage,
} from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';
import {
  decodeDataUrl,
  ensureDataUrlExactResolution,
  makeAmazonMain,
  makeFormatImage,
  makeWhiteMain,
  makeInfographic,
  auditMarketplaceImage,
  auditFidelity,
  makeShopifyHero,
  normalizeAspectRatio,
  type QaReport,
} from '@/server/pipeline';
import type { FidelityReport } from '@/types/images';
import { ALLOWED_PRESETS, MARKETPLACE_PRESETS, buildGenerationPrompt } from '@/server/prompts';
import { estimateImageCostUsd } from '@/server/pricing';
import { lookupModel, parseThinkingLevel, toDataUrl } from '@/server/routeUtils';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Cap a single request so it cannot outlive the platform limit. */
const MAX_GENERATIONS_PER_REQUEST = 12;
const REQUEST_BUDGET_MS = 260_000;

interface GeneratedImage {
  id: string;
  url: string;
  template: string;
  template_id: string;
  aspect_ratio: string;
  resolution: string;
  quality: string;
  model: string;
  preset: string;
  timestamp: string;
  isFavorite: boolean;
  source_input_index: number;
  source_input_name: string;
  width?: number | null;
  height?: number | null;
  resized?: boolean;
  export_name?: string;
  qa?: QaReport;
  fidelity?: FidelityReport;
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(`generate:${clientIp(request)}`, 60, 600);
    const form = await readFormData(request);

    const templateId = (formString(form, 'template_id') || '').trim();
    const preset = (formString(form, 'preset') || 'studio').trim().toLowerCase();
    if (!ALLOWED_PRESETS.has(preset)) {
      throw new HttpError(
        400,
        `Unsupported preset '${preset}'. Allowed values: ${[...ALLOWED_PRESETS].sort().join(', ')}`
      );
    }
    const isMarketplace = MARKETPLACE_PRESETS.has(preset);
    if (!templateId && !isMarketplace) throw new HttpError(400, 'template_id is required');

    const parsedCount = Number.parseInt((formString(form, 'image_count') || '1').trim(), 10);
    if (!Number.isInteger(parsedCount)) throw new HttpError(400, 'image_count must be a valid integer');
    const requestedCount = isMarketplace ? 1 : Math.max(1, Math.min(parsedCount, 3));

    const files = formFiles(form, 'images', 'images[]', 'image');
    if (files.length === 0) throw new HttpError(400, 'At least one image file is required');
    if (files.length > 10) throw new HttpError(400, 'Maximum 10 input images per request');
    for (const file of files) {
      if (!(file.type || '').startsWith('image/')) throw new HttpError(400, 'All files must be images');
    }

    const { definition, adapter } = lookupModel(formString(form, 'model') || DEFAULT_MODEL_ID);
    const apiKey = resolveApiKey(request, definition.provider, definition.id);

    const quality = formString(form, 'image_quality') || 'high';
    let aspectRatio: string;
    let resolution: string;
    const outputPreset = getOutputPreset(preset);
    if (isMarketplace) {
      aspectRatio = outputPreset?.ratio ?? '1:1';
      if (!definition.supported_aspect_ratios.includes(aspectRatio)) {
        throw new HttpError(
          400,
          `The ${outputPreset?.label ?? preset} preset needs the ${aspectRatio} aspect ratio, which model '${definition.id}' does not support. Choose Nano Banana 3.`
        );
      }
      const wanted = outputPreset?.resolution ?? '2K';
      resolution = definition.supported_resolutions.includes(wanted)
        ? wanted
        : definition.supported_resolutions.includes('2K')
          ? '2K'
          : '1K';
    } else {
      aspectRatio = normalizeAspectRatio(formString(form, 'aspect_ratio') || '1:1');
      if (!definition.supported_aspect_ratios.includes(aspectRatio)) {
        throw new HttpError(
          400,
          `Aspect ratio '${formString(form, 'aspect_ratio')}' is not supported for model '${definition.id}'. ` +
            `Allowed values: ${[...definition.supported_aspect_ratios].sort().join(', ')}`
        );
      }
      resolution = (formString(form, 'resolution') || '1K').trim().toUpperCase();
      if (!definition.supported_resolutions.includes(resolution)) {
        throw new HttpError(
          400,
          `Resolution '${formString(form, 'resolution')}' is not supported for model '${definition.id}'. ` +
            `Allowed values: ${[...definition.supported_resolutions].sort().join(', ')}`
        );
      }
    }

    const inputs: UploadedImage[] = [];
    const seen = new Set<string>();
    for (const file of files) {
      const upload = await readImageUpload(file);
      const hash = createHash('sha256').update(upload.bytes).digest('hex');
      if (seen.has(hash)) continue;
      seen.add(hash);
      inputs.push(upload);
    }
    if (inputs.length === 0) throw new HttpError(400, 'At least one unique image file is required');
    if (inputs.length * requestedCount > MAX_GENERATIONS_PER_REQUEST) {
      throw new HttpError(
        400,
        `This request would create ${inputs.length * requestedCount} images. The limit is ${MAX_GENERATIONS_PER_REQUEST} per request; split it into smaller batches.`
      );
    }

    const { prompt, templateName } = buildGenerationPrompt({
      preset,
      templateId,
      useCustomPrompt: parseBool(form.get('use_custom_prompt')),
      customPrompt: formString(form, 'custom_prompt'),
      backgroundColor: formString(form, 'background_color') || 'white',
      aspectRatio,
      resolution,
      quality,
    });

    let modelOptions: Record<string, OptionValue> = {};
    try {
      modelOptions = sanitizeModelOptions(definition, form.get('model_options'));
    } catch (err) {
      if (err instanceof ModelOptionsError) throw new HttpError(400, err.message);
      throw err;
    }
    const thinkingLevel = parseThinkingLevel(form);
    const grounding = parseBool(form.get('grounding'));
    const images: GeneratedImage[] = [];
    let lastAdapterError: ProviderAdapterError | null = null;
    const deadline = Date.now() + REQUEST_BUDGET_MS;
    let stoppedEarly = false;
    for (const [inputIndex, input] of inputs.entries()) {
      for (let i = 0; i < requestedCount; i += 1) {
        if (Date.now() > deadline) {
          stoppedEarly = true;
          break;
        }
        try {
          const result = await adapter.generate({
            model: definition,
            apiKey,
            prompt,
            imageBytes: input.bytes,
            mimeType: input.mimeType,
            aspectRatio,
            resolution,
            quality,
            options: modelOptions,
            thinkingLevel,
            grounding,
          });
          const asset = result.assets[0];
          if (!asset) continue;
          images.push({
            id: `${Date.now() / 1000}_${inputIndex}_${i}`,
            url: toDataUrl(asset.data, asset.mimeType),
            template: templateName,
            template_id: templateId,
            aspect_ratio: aspectRatio,
            resolution,
            quality,
            model: definition.id,
            preset,
            timestamp: new Date().toISOString(),
            isFavorite: false,
            source_input_index: inputIndex,
            source_input_name: input.filename,
          });
        } catch (error) {
          if (error instanceof ProviderAdapterError) lastAdapterError = error;
          console.error(`Error generating image ${i + 1}:`, error instanceof Error ? error.message : error);
        }
      }
      if (stoppedEarly) break;
    }

    if (images.length === 0) {
      if (lastAdapterError && [401, 429].includes(lastAdapterError.statusCode)) {
        throw new HttpError(lastAdapterError.statusCode, lastAdapterError.message);
      }
      throw new HttpError(
        502,
        "The AI couldn't render this product. Try again, or switch to another product photo or model."
      );
    }

    if (isMarketplace) {
      const bullets = (formString(form, 'infographic_bullets') || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      for (const image of images) {
        const raw = decodeDataUrl(image.url);
        const stem = path.parse(image.source_input_name || 'product').name;
        let processed;
        if (preset === 'amazon_main') {
          processed = await makeAmazonMain(raw);
          image.template = 'Amazon Main';
          image.export_name = `${stem}_amazon_main.jpg`;
        } else if (preset === 'shopify_hero') {
          processed = await makeShopifyHero(raw);
          image.template = 'Shopify Hero';
          image.export_name = `${stem}_shopify_hero.jpg`;
        } else if (outputPreset && outputPreset.background === 'white') {
          processed = await makeWhiteMain(raw, { size: outputPreset.width, maxBytes: outputPreset.maxBytes, mode: preset });
          image.template = outputPreset.label;
          image.export_name = `${stem}_${preset}.jpg`;
        } else if (outputPreset) {
          processed = await makeFormatImage(raw, {
            width: outputPreset.width,
            height: outputPreset.height,
            maxBytes: outputPreset.maxBytes,
            mode: preset,
          });
          image.template = outputPreset.label;
          image.export_name = `${stem}_${preset}.jpg`;
        } else {
          processed = await makeInfographic(raw, {
            headline: formString(form, 'infographic_headline'),
            subheadline: formString(form, 'infographic_subheadline'),
            bullets,
            accent: formString(form, 'infographic_accent') || '#0f172a',
          });
          image.template = 'Infographic';
          image.export_name = `${stem}_infographic.jpg`;
        }
        image.template_id = templateId || preset;
        image.url = processed.data_url;
        image.width = processed.width;
        image.height = processed.height;
        image.aspect_ratio = outputPreset?.ratio ?? '1:1';
        image.resolution = `${processed.width}x${processed.height}`;
        image.quality = 'marketplace';
        const finalBytes = decodeDataUrl(processed.data_url);
        const qa = await auditMarketplaceImage(finalBytes, preset);
        if (qa) image.qa = qa;
        const sourceInput = inputs[image.source_input_index];
        if (sourceInput) {
          const fidelity = await auditFidelity(sourceInput.bytes, finalBytes);
          if (fidelity) image.fidelity = fidelity;
        }
      }
    } else {
      for (const image of images) {
        const adjusted = await ensureDataUrlExactResolution(
          image.url,
          definition.id,
          aspectRatio,
          resolution,
          getTargetDimensions
        );
        image.url = adjusted.url;
        if (adjusted.width) image.width = adjusted.width;
        if (adjusted.height) image.height = adjusted.height;
        image.resized = adjusted.resized;
        const sourceInput = inputs[image.source_input_index];
        if (sourceInput) {
          const fidelity = await auditFidelity(sourceInput.bytes, decodeDataUrl(adjusted.url));
          if (fidelity) image.fidelity = fidelity;
        }
      }
    }

    return NextResponse.json({
      success: true,
      images,
      stopped_early: stoppedEarly || undefined,
      estimated_cost_usd: estimateImageCostUsd(definition.id, resolution, images.length),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
