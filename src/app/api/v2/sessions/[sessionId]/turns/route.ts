import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { DEFAULT_MODEL_ID, type MaskMode, type ReferenceImageInput } from '@/server/adapters';
import { estimateImageCostUsd } from '@/server/pricing';
import {
  HttpError,
  errorResponse,
  formFiles,
  formString,
  parseBool,
  readFormData,
  readImageUpload,
  resolveApiKey,
} from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';
import {
  adapterErrorToHttp,
  imageSize,
  lookupModel,
  optionalString,
  parseThinkingLevel,
  toDataUrl,
  validateRatio,
  validateResolution,
} from '@/server/routeUtils';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse> {
  try {
    const { sessionId } = await context.params;
    await enforceRateLimit(`turns:${clientIp(request)}`, 60, 300);
    const form = await readFormData(request);

    const prompt = (formString(form, 'prompt') || '').trim();
    if (!prompt) throw new HttpError(400, 'Instruction prompt is required.');

    const { definition, adapter } = lookupModel(formString(form, 'model') || DEFAULT_MODEL_ID);
    if (!definition.supports_multi_turn) {
      throw new HttpError(
        400,
        `Model '${definition.id}' (${definition.provider}) does not support multi-turn editing sessions.`
      );
    }

    const ratio = validateRatio(definition, formString(form, 'aspect_ratio') || '1:1');
    const resolution = validateResolution(definition, formString(form, 'resolution') || '1K', '1K');

    const rawMaskMode = (formString(form, 'mask_mode') || '').trim().toLowerCase();
    if (rawMaskMode && rawMaskMode !== 'binary' && rawMaskMode !== 'visual_annotation') {
      throw new HttpError(400, "Invalid mask_mode. Expected 'binary' or 'visual_annotation'.");
    }
    const maskMode = (rawMaskMode || null) as MaskMode | null;

    const transparent = parseBool(form.get('transparent_background'));
    if (transparent && !definition.supports_transparency) {
      throw new HttpError(400, `Model '${definition.id}' does not support native transparent background output.`);
    }

    if (maskMode === 'binary') {
      if (!definition.supports_binary_mask) {
        throw new HttpError(400, `Model '${definition.id}' does not support binary mask editing.`);
      }
      if (definition.max_mask_resolution === '2K' && (resolution === '4K' || resolution === '8K')) {
        throw new HttpError(
          400,
          `Binary mask editing on '${definition.id}' supports up to 2K resolution (~4.2 MP); requested '${resolution}'.`
        );
      }
    } else if (maskMode === 'visual_annotation' && !definition.supports_soft_mask) {
      throw new HttpError(400, `Model '${definition.id}' does not support visual-annotation editing.`);
    }

    const apiKey = resolveApiKey(request, definition.provider, definition.id);

    const [imageFile] = formFiles(form, 'image');
    const [maskFile] = formFiles(form, 'mask');
    const primary = imageFile ? await readImageUpload(imageFile) : null;
    const mask = maskFile ? await readImageUpload(maskFile) : null;

    if (maskMode === 'binary' && (!primary || !mask)) {
      throw new HttpError(400, 'Binary mask editing requires both a base image and a lossless PNG mask.');
    }
    if (maskMode === 'visual_annotation' && !mask) {
      throw new HttpError(400, 'Visual-annotation editing requires an annotated image.');
    }

    const references: ReferenceImageInput[] = [];
    for (const file of formFiles(form, 'references')) {
      const item = await readImageUpload(file);
      references.push({ data: item.bytes, mimeType: item.mimeType, name: item.filename });
    }

    const totalRefs = (primary ? 1 : 0) + references.length;
    if (definition.max_reference_images !== null && totalRefs > definition.max_reference_images) {
      throw new HttpError(
        400,
        `Model '${definition.id}' allows at most ${definition.max_reference_images} reference images, received ${totalRefs}.`
      );
    }

    const previousInteractionId = optionalString(form, 'previous_interaction_id');
    if (!previousInteractionId && totalRefs === 0 && !mask) {
      throw new HttpError(
        400,
        'Provide at least one image or a previous_interaction_id to continue a session.'
      );
    }

    let result;
    try {
      result = await adapter.generate({
        model: definition,
        apiKey,
        prompt,
        imageBytes: primary?.bytes ?? null,
        mimeType: primary?.mimeType ?? 'image/jpeg',
        maskBytes: mask?.bytes ?? null,
        maskMode,
        transparentBackground: transparent,
        referenceImages: references,
        previousInteractionId,
        multiTurn: true,
        aspectRatio: ratio,
        resolution,
        outputMimeType: transparent ? 'image/png' : formString(form, 'output_mime_type') || 'image/png',
        thinkingLevel: parseThinkingLevel(form),
        grounding: parseBool(form.get('grounding')),
      });
    } catch (error) {
      adapterErrorToHttp(error);
    }

    const assets = await Promise.all(
      result.assets.map(async (asset, index) => ({
        id: `asset_${randomBytes(6).toString('hex')}_${index}`,
        url: toDataUrl(asset.data, asset.mimeType),
        mime_type: asset.mimeType,
        ...(await imageSize(asset.data)),
      }))
    );

    return NextResponse.json({
      success: true,
      session_id: sessionId,
      interaction_id: result.interactionId ?? null,
      model_id: result.modelId,
      provider: result.provider,
      output_text: result.outputText ?? null,
      estimated_cost_usd: estimateImageCostUsd(definition.id, resolution, assets.length),
      assets,
      turn: {
        prompt,
        aspect_ratio: ratio,
        resolution,
        mask_mode: maskMode,
        transparent_background: transparent,
        reference_count: totalRefs,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
