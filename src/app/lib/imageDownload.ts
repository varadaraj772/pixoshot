import type { GeneratedImageRecord } from '../../types/images';
import { imageRecordToBlob } from './imageBlobs';
import { stampBlobProvenance, type ProvenanceOptions } from './provenance';

export const provenanceOptionsFor = (
  image: Pick<GeneratedImageRecord, 'provenanceKind' | 'containsSyntheticPerformer' | 'timestamp'>
): ProvenanceOptions => ({
  sourceType: image.provenanceKind ?? 'trainedAlgorithmicMedia',
  creatorTool: 'Pixoshot',
  createDate: image.timestamp,
  keywords: image.containsSyntheticPerformer ? ['contains-synthetic-performer'] : [],
});

/**
 * Full-resolution bytes for a download, with IPTC DigitalSourceType metadata embedded.
 * Every raster export goes through this so Google Merchant Center and Amazon disclosures
 * are not lost in the ZIP or single-file paths.
 */
export async function imageRecordToStampedBlob(image: GeneratedImageRecord): Promise<Blob> {
  const blob = await imageRecordToBlob(image);
  return stampBlobProvenance(blob, provenanceOptionsFor(image));
}
