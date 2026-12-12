import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { DEFAULT_MODEL_ID } from '@/server/adapters';
import { HttpError, errorResponse, formFiles, formString, readFormData, readImageUpload, resolveApiKey } from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';
import {
  adapterErrorToHttp,
  lookupModel,
  optionalString,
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
    await enforceRateLimit(`decompose:${clientIp(request)}`, 30, 300);
    const form = await readFormData(request);

    const { definition, adapter } = lookupModel(formString(form, 'model') || DEFAULT_MODEL_ID);
    if (!definition.supports_layer_decomposition) {
      throw new HttpError(
        400,
        `Model '${definition.id}' (${definition.provider}) does not support native layer decomposition.`
      );
    }

    const ratio = validateRatio(definition, formString(form, 'aspect_ratio') || '1:1');
    const resolution = validateResolution(definition, formString(form, 'resolution') || '2K', '2K');

    const thinking = (formString(form, 'thinking_level') || 'high').trim().toLowerCase();
    if (thinking !== 'low' && thinking !== 'medium' && thinking !== 'high') {
      throw new HttpError(400, "Invalid thinking_level. Expected 'low', 'medium', or 'high'.");
    }

    const rawLayers = optionalString(form, 'target_layers');
    let targetLayers: number | null = null;
    if (rawLayers !== null) {
      targetLayers = Number.parseInt(rawLayers, 10);
      if (!Number.isInteger(targetLayers) || targetLayers < 2 || targetLayers > 12) {
        throw new HttpError(400, 'target_layers must be between 2 and 12.');
      }
    }

    const apiKey = resolveApiKey(request, definition.provider, definition.id);

    const [file] = formFiles(form, 'image');
    if (!file) throw new HttpError(422, 'image is required');
    if (!(file.type || '').startsWith('image/')) throw new HttpError(400, 'Uploaded file must be an image.');
    const image = await readImageUpload(file, 'Image');

    let result;
    try {
      result = await adapter.decomposeLayers({
        model: definition,
        apiKey,
        imageBytes: image.bytes,
        mimeType: image.mimeType || 'image/png',
        instructions: optionalString(form, 'instructions'),
        targetLayers,
        aspectRatio: ratio,
        resolution,
        thinkingLevel: thinking,
        previousInteractionId: optionalString(form, 'previous_interaction_id'),
      });
    } catch (error) {
      adapterErrorToHttp(error);
    }

    return NextResponse.json({
      success: true,
      session_id: sessionId,
      decomposition_id: `decomp_${randomBytes(6).toString('hex')}`,
      interaction_id: result.interactionId ?? null,
      model_id: result.modelId,
      provider: result.provider,
      canvas_width: result.canvasWidth,
      canvas_height: result.canvasHeight,
      alignment_guaranteed: result.alignmentGuaranteed,
      alignment_note: result.alignmentNote,
      output_text: result.outputText ?? null,
      layers: result.layers.map((layer) => ({
        id: layer.layerId,
        name: layer.name,
        order: layer.order,
        url: toDataUrl(layer.data, layer.mimeType),
        mime_type: layer.mimeType,
        width: layer.metadata.width,
        height: layer.metadata.height,
        has_alpha: layer.metadata.hasAlpha,
        offset_x: layer.metadata.offsetX,
        offset_y: layer.metadata.offsetY,
        alignment_mode: layer.metadata.alignmentMode,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
