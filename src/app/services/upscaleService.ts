import { getApiBaseUrl } from '../lib/config';

export type UpscaleTarget = '2K' | '4K' | '8K';

export interface UpscaledAsset {
  id: string;
  url: string;
  mime_type: string;
  width: number | null;
  height: number | null;
}

interface UpscaleResponse {
  success: boolean;
  assets?: UpscaledAsset[];
  detail?: string;
}

/** Native Nano Banana 3 upscaling of one generated image. Accepts bytes or a legacy URL. */
export async function upscaleImage(
  image: Blob | string,
  target: UpscaleTarget,
  model: string
): Promise<UpscaledAsset> {
  const blob = typeof image === 'string' ? await (await fetch(image)).blob() : image;
  const form = new FormData();
  form.append('images', new File([blob], 'image', { type: blob.type || 'image/png' }));
  form.append('target', target);
  form.append('model', model);

  const response = await fetch(`${getApiBaseUrl()}/api/v2/upscale`, { method: 'POST', body: form });
  const data = (await response.json().catch(() => ({}))) as UpscaleResponse;
  if (!response.ok || !data.success) {
    throw new Error(data.detail || `Upscale failed (HTTP ${response.status})`);
  }
  const asset = data.assets?.[0];
  if (!asset) throw new Error('Upscale returned no image');
  return asset;
}
