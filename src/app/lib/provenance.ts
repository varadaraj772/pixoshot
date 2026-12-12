/**
 * Adds IPTC/XMP provenance metadata to raster images without re-encoding them.
 *
 * Google Merchant Center requires generative-AI images to carry the IPTC
 * `DigitalSourceType` value, and Amazon uses the `contains-synthetic-performer` keyword
 * for fully synthetic people. This module works in both Node and the browser.
 */

export type DigitalSourceType =
  | 'trainedAlgorithmicMedia'
  | 'compositeSynthetic'
  | 'algorithmicMedia';

export interface ProvenanceOptions {
  /** Defaults to trainedAlgorithmicMedia, the value Google names in its examples. */
  sourceType?: DigitalSourceType;
  creatorTool?: string;
  createDate?: Date | string;
  /** Extra IPTC keywords, for example contains-synthetic-performer. */
  keywords?: string[];
}

const SOURCE_URI: Record<DigitalSourceType, string> = {
  trainedAlgorithmicMedia:
    'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia',
  compositeSynthetic: 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeSynthetic',
  algorithmicMedia: 'http://cv.iptc.org/newscodes/digitalsourcetype/algorithmicMedia',
};

const XMP_JPEG_HEADER = 'http://ns.adobe.com/xap/1.0/\0';
const PNG_XMP_KEYWORD = 'XML:com.adobe.xmp';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xmpDate(value: Date | string | undefined): string {
  const date = value instanceof Date ? value : value ? new Date(value) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return `${safe.toISOString().slice(0, 19)}Z`;
}

export function createXmpPacket(options: ProvenanceOptions = {}): string {
  const sourceType = options.sourceType ?? 'trainedAlgorithmicMedia';
  const keywordItems = (options.keywords ?? [])
    .map((keyword) => keyword.trim())
    .filter(Boolean)
    .map((keyword) => `<rdf:li>${escapeXml(keyword)}</rdf:li>`)
    .join('');
  const subject = keywordItems
    ? `<dc:subject><rdf:Bag>${keywordItems}</rdf:Bag></dc:subject>`
    : '';

  return [
    '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Pixoshot">',
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '<rdf:Description rdf:about=""',
    ' xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"',
    ' xmlns:xmp="http://ns.adobe.com/xap/1.0/"',
    ' xmlns:dc="http://purl.org/dc/elements/1.1/"',
    ` Iptc4xmpExt:DigitalSourceType="${SOURCE_URI[sourceType]}"`,
    ` xmp:CreatorTool="${escapeXml(options.creatorTool ?? 'Pixoshot')}"`,
    ` xmp:CreateDate="${xmpDate(options.createDate)}">`,
    subject,
    '</rdf:Description>',
    '</rdf:RDF>',
    '</x:xmpmeta>',
    '<?xpacket end="w"?>',
  ].join('');
}

function concatChunks(chunks: Uint8Array[], total: number): Uint8Array {
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

function u16be(bytes: Uint8Array, offset: number): number {
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

function u32be(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) >>> 0) +
    (bytes[offset + 1]! << 16) +
    (bytes[offset + 2]! << 8) +
    bytes[offset + 3]!
  );
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset]! +
    (bytes[offset + 1]! << 8) +
    (bytes[offset + 2]! << 16) +
    ((bytes[offset + 3]! << 24) >>> 0)
  );
}

function writeU32be(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff;
  target[offset + 1] = (value >>> 16) & 0xff;
  target[offset + 2] = (value >>> 8) & 0xff;
  target[offset + 3] = value & 0xff;
}

function writeU32le(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff;
  target[offset + 1] = (value >>> 8) & 0xff;
  target[offset + 2] = (value >>> 16) & 0xff;
  target[offset + 3] = (value >>> 24) & 0xff;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function startsWith(bytes: Uint8Array, offset: number, text: string): boolean {
  const encoded = new TextEncoder().encode(text);
  if (offset + encoded.length > bytes.length) return false;
  return encoded.every((byte, index) => bytes[offset + index] === byte);
}

function stampJpeg(bytes: Uint8Array, xmp: string): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const payload = new TextEncoder().encode(XMP_JPEG_HEADER + xmp);
  const segmentLength = payload.length + 2;
  if (segmentLength > 0xffff) return bytes;

  const chunks: Uint8Array[] = [new Uint8Array([0xff, 0xd8])];
  let total = 2;
  let position = 2;

  // Copy metadata segments after SOI, dropping an existing XMP APP1.
  while (position + 4 <= bytes.length && bytes[position] === 0xff) {
    const marker = bytes[position + 1]!;
    if (marker === 0xda || marker === 0xd9) break;
    const length = u16be(bytes, position + 2);
    const end = position + 2 + length;
    if (length < 2 || end > bytes.length) return bytes;
    const isXmp = marker === 0xe1 && startsWith(bytes, position + 4, XMP_JPEG_HEADER);
    if (!isXmp) {
      const segment = bytes.subarray(position, end);
      chunks.push(segment);
      total += segment.length;
    }
    position = end;
  }

  const app1 = new Uint8Array(4 + payload.length);
  app1[0] = 0xff;
  app1[1] = 0xe1;
  app1[2] = (segmentLength >>> 8) & 0xff;
  app1[3] = segmentLength & 0xff;
  app1.set(payload, 4);

  const rest = bytes.subarray(position);
  // Keep the XMP segment first so readers that stop at the first APP1 find it.
  const ordered = [chunks[0]!, app1, ...chunks.slice(1), rest];
  total += app1.length + rest.length;
  return concatChunks(ordered, total);
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const chunk = new Uint8Array(12 + data.length);
  writeU32be(chunk, 0, data.length);
  chunk.set(typeBytes, 4);
  chunk.set(data, 8);
  writeU32be(chunk, 8 + data.length, crc32(concatChunks([typeBytes, data], typeBytes.length + data.length)));
  return chunk;
}

function createItxtChunk(xmp: string): Uint8Array {
  const keyword = new TextEncoder().encode(PNG_XMP_KEYWORD);
  const text = new TextEncoder().encode(xmp);
  const data = new Uint8Array(keyword.length + 1 + 2 + 1 + 1 + text.length);
  let offset = 0;
  data.set(keyword, offset);
  offset += keyword.length;
  data[offset] = 0; // keyword terminator
  offset += 1;
  data[offset] = 0; // uncompressed
  { offset += 1; data[offset] = 0; offset += 1; } // compression method (unused when uncompressed)
  data[offset] = 0; // language tag terminator
  offset += 1;
  data[offset] = 0; // translated keyword terminator
  offset += 1;
  data.set(text, offset);
  return pngChunk('iTXt', data);
}

function stampPng(bytes: Uint8Array, xmp: string): Uint8Array {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 8 || signature.some((byte, index) => bytes[index] !== byte)) return bytes;

  const chunks: Uint8Array[] = [bytes.subarray(0, 8)];
  let total = 8;
  let position = 8;

  while (position + 12 <= bytes.length) {
    const length = u32be(bytes, position);
    const type = String.fromCharCode(bytes[position + 4]!, bytes[position + 5]!, bytes[position + 6]!, bytes[position + 7]!);
    const end = position + 12 + length;
    if (end > bytes.length) return bytes;

    if (type === 'IEND') {
      const itxt = createItxtChunk(xmp);
      chunks.push(itxt);
      total += itxt.length;
      const rest = bytes.subarray(position);
      chunks.push(rest);
      total += rest.length;
      return concatChunks(chunks, total);
    }

    const isXmp =
      type === 'iTXt' &&
      startsWith(bytes, position + 8, PNG_XMP_KEYWORD) &&
      bytes[position + 8 + PNG_XMP_KEYWORD.length] === 0;
    if (!isXmp) {
      const chunk = bytes.subarray(position, end);
      chunks.push(chunk);
      total += chunk.length;
    }
    position = end;
  }
  return bytes;
}

function stampWebp(bytes: Uint8Array, xmp: string): Uint8Array {
  if (
    bytes.length < 12 ||
    !startsWith(bytes, 0, 'RIFF') ||
    !startsWith(bytes, 8, 'WEBP')
  ) {
    return bytes;
  }

  const chunks: Uint8Array[] = [bytes.subarray(0, 12)];
  let total = 12;
  let position = 12;
  while (position + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[position]!, bytes[position + 1]!, bytes[position + 2]!, bytes[position + 3]!);
    const size = u32le(bytes, position + 4);
    const padded = size + (size % 2);
    const end = position + 8 + padded;
    if (end > bytes.length) return bytes;
    if (type !== 'XMP ') {
      const chunk = bytes.subarray(position, end);
      chunks.push(chunk);
      total += chunk.length;
    }
    position = end;
  }

  const text = new TextEncoder().encode(xmp);
  const paddedLength = text.length + (text.length % 2);
  const xmpChunk = new Uint8Array(8 + paddedLength);
  xmpChunk.set(new TextEncoder().encode('XMP '), 0);
  writeU32le(xmpChunk, 4, text.length);
  xmpChunk.set(text, 8);
  chunks.push(xmpChunk);
  total += xmpChunk.length;

  const output = concatChunks(chunks, total);
  writeU32le(output, 4, total - 8);
  return output;
}

/** Returns the original bytes unchanged when the format is unsupported or malformed. */
export function stampProvenance(
  bytes: Uint8Array,
  mimeType: string,
  options: ProvenanceOptions = {}
): Uint8Array {
  const mime = (mimeType || '').split(';')[0]!.trim().toLowerCase();
  const xmp = createXmpPacket(options);
  try {
    if (mime === 'image/jpeg' || mime === 'image/jpg') return stampJpeg(bytes, xmp);
    if (mime === 'image/png') return stampPng(bytes, xmp);
    if (mime === 'image/webp') return stampWebp(bytes, xmp);
  } catch {
    return bytes;
  }
  return bytes;
}

function detectMime(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (startsWith(bytes, 0, 'RIFF') && startsWith(bytes, 8, 'WEBP')) return 'image/webp';
  return '';
}

export async function stampBlobProvenance(
  blob: Blob,
  options: ProvenanceOptions = {}
): Promise<Blob> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const mime = blob.type || detectMime(bytes);
  const stamped = stampProvenance(bytes, mime, options);
  if (stamped === bytes) return blob;
  return new Blob([stamped as BlobPart], { type: mime || blob.type || 'image/png' });
}
