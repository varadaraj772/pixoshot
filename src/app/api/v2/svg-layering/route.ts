import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { DEFAULT_MODEL_ID } from '@/server/adapters';
import { HttpError, errorResponse, formFiles, formString, readFormData, readImageUpload, resolveApiKey } from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';
import { adapterErrorToHttp, lookupModel, optionalString, toDataUrl, validateRatio } from '@/server/routeUtils';

export const runtime = 'nodejs';
export const maxDuration = 300;

const SOURCE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(`svg-layering:${clientIp(request)}`, 30, 300);
    const form = await readFormData(request);
    const { definition, adapter } = lookupModel(formString(form, 'model') || DEFAULT_MODEL_ID);
    if (!definition.supports_svg_layering) {
      throw new HttpError(
        400,
        `Model '${definition.id}' (${definition.provider}) does not support native editable SVG layering.`
      );
    }

    const resolution = (formString(form, 'resolution') || '2K').trim().toUpperCase();
    if (!['1K', '2K'].includes(resolution) || !definition.supported_resolutions.includes(resolution)) {
      throw new HttpError(
        400,
        `Resolution '${resolution}' is not supported for SVG layering on '${definition.id}'. Use '1K' or '2K'.`
      );
    }
    const ratio = validateRatio(definition, formString(form, 'aspect_ratio') || '1:1');

    const prompt = optionalString(form, 'prompt');
    const instructions = optionalString(form, 'instructions');
    const [file] = formFiles(form, 'image');
    if (!file && !prompt) {
      throw new HttpError(400, 'Provide a source image or a text prompt for SVG layering.');
    }

    let imageBytes: Uint8Array | null = null;
    let imageMime: string | null = null;
    if (file) {
      imageMime = (file.type || '').toLowerCase().split(';')[0]?.trim() || '';
      if (!SOURCE_MIMES.has(imageMime)) {
        throw new HttpError(
          400,
          `Unsupported source image format '${imageMime || 'unknown'}'. Expected PNG, JPEG, or WebP.`
        );
      }
      imageBytes = (await readImageUpload(file, 'Image')).bytes;
    }

    const apiKey = resolveApiKey(request, definition.provider, definition.id);

    let result;
    try {
      result = await adapter.generateSvgLayers({
        model: definition,
        apiKey,
        prompt,
        imageBytes,
        mimeType: imageMime,
        instructions,
        aspectRatio: ratio,
        resolution,
      });
    } catch (error) {
      adapterErrorToHttp(error);
    }

    return NextResponse.json({
      success: true,
      svg_id: `svg_${randomBytes(6).toString('hex')}`,
      model_id: result.modelId,
      provider: result.provider,
      svg: result.svgText,
      png_preview_url: result.pngPreviewBytes ? toDataUrl(result.pngPreviewBytes, 'image/png') : null,
      width: result.width,
      height: result.height,
      view_box: result.viewBox,
      layers: result.layers.map((l) => ({
        id: l.id,
        name: l.name,
        tag: l.tag,
        order: l.order,
        editable_text: l.editableText,
        has_raster: l.hasRaster,
      })),
      warnings: result.warnings,
      output_text: result.outputText ?? null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
