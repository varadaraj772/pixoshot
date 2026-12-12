import type { GeneratedImageRecord } from '../../types/images';

/**
 * Returns the full-resolution bytes for a saved image. New records keep a Blob; older
 * records kept a base64 data URL, which is fetched and converted on demand.
 */
export async function imageRecordToBlob(
  image: Pick<GeneratedImageRecord, 'blob' | 'url'>
): Promise<Blob> {
  if (image.blob) return image.blob;
  if (!image.url) throw new Error('Image data is unavailable.');
  return (await fetch(image.url)).blob();
}
