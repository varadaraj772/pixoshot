import { NextResponse } from 'next/server';
import { DEFAULT_MODEL_ID, type ReferenceImageInput, type UpscaleTarget } from '@/server/adapters';
import { HttpError, errorResponse, formFiles, formString, readFormData, readImageUpload, resolveApiKey } from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';
import { adapterErrorToHttp, imageSize, lookupModel, toDataUrl } from '@/server/routeUtils';

export const runtime = 'nodejs';
export const maxDuration = 300;

const TARGETS = new Set(['2K', '4K', '8K']);

/** Native Nano Banana 3 upscaling to 2K, 4K or 8K (1 to 14 images per request). */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(`upscale:${clientIp(request)}`, 30, 300);
    const form = await readFormData(request);
    const { definition, adapter } = lookupModel(formString(form, 'model') || DEFAULT_MODEL_ID);
    if (!definition.supports_upscale) {
      throw new HttpError(400, `Model '${definition.id}' (${definition.provider}) does not support native upscaling.`);
    }

    const target = (formString(form, 'target') || '4K').trim().toUpperCase();
    if (!TARGETS.has(target)) throw new HttpError(400, "Invalid target. Expected '2K', '4K', or '8K'.");

    const files = formFiles(form, 'images', 'image');
    if (files.length < 1 || files.length > 14) {
      throw new HttpError(400, 'Provide between 1 and 14 images to upscale.');
    }
    const images: ReferenceImageInput[] = [];
    for (const file of files) {
      const item = await readImageUpload(file);
      images.push({ data: item.bytes, mimeType: item.mimeType, name: item.filename });
    }

    const apiKey = resolveApiKey(request, definition.provider, definition.id);

    let result;
    try {
      result = await adapter.upscale({ model: definition, apiKey, images, target: target as UpscaleTarget });
    } catch (error) {
      adapterErrorToHttp(error);
    }

    const assets = await Promise.all(
      result.assets.map(async (asset, index) => ({
        id: `up_${index}`,
        url: toDataUrl(asset.data, asset.mimeType),
        mime_type: asset.mimeType,
        ...(await imageSize(asset.data)),
      }))
    );
    return NextResponse.json({ success: true, model_id: result.modelId, target, assets });
  } catch (error) {
    return errorResponse(error);
  }
}
