// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { createXmpPacket, stampProvenance } from '../app/lib/provenance';

const makeImage = (format: 'jpeg' | 'png' | 'webp') =>
  sharp({ create: { width: 48, height: 32, channels: 3, background: { r: 180, g: 120, b: 60 } } })
    .toFormat(format)
    .toBuffer();

describe('image provenance metadata', () => {
  it('writes IPTC DigitalSourceType into JPEG without changing pixels', async () => {
    const source = await makeImage('jpeg');
    const stamped = stampProvenance(new Uint8Array(source), 'image/jpeg', {
      keywords: ['contains-synthetic-performer'],
    });
    const meta = await sharp(Buffer.from(stamped)).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(48);
    expect(meta.height).toBe(32);
    const xmp = meta.xmp?.toString() ?? '';
    expect(xmp).toContain('Iptc4xmpExt:DigitalSourceType');
    expect(xmp).toContain('trainedAlgorithmicMedia');
    expect(xmp).toContain('contains-synthetic-performer');
    expect(xmp).toContain('Pixoshot');
  });

  it('writes XMP into PNG as a valid iTXt chunk', async () => {
    const source = await makeImage('png');
    const stamped = stampProvenance(new Uint8Array(source), 'image/png', {
      sourceType: 'compositeSynthetic',
    });
    const meta = await sharp(Buffer.from(stamped)).metadata();
    expect(meta.format).toBe('png');
    expect(meta.width).toBe(48);
    const xmp = Buffer.from(stamped).toString('latin1');
    expect(xmp).toContain('compositeSynthetic');
  });

  it('writes XMP into WebP as a RIFF XMP chunk', async () => {
    const source = await makeImage('webp');
    const stamped = stampProvenance(new Uint8Array(source), 'image/webp');
    const meta = await sharp(Buffer.from(stamped)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(48);
    expect(Buffer.from(stamped).toString('latin1')).toContain('trainedAlgorithmicMedia');
  });

  it('replaces a previous Pixoshot XMP block instead of duplicating it', async () => {
    const source = await makeImage('jpeg');
    const once = stampProvenance(new Uint8Array(source), 'image/jpeg');
    const twice = stampProvenance(once, 'image/jpeg', { sourceType: 'algorithmicMedia' });
    const text = Buffer.from(twice).toString('latin1');
    expect(text.split('<x:xmpmeta').length - 1).toBe(1);
    expect(text).toContain('algorithmicMedia');
  });

  it('returns unsupported or malformed input unchanged', () => {
    const bytes = new Uint8Array([1, 2, 3, 4]);
    expect(stampProvenance(bytes, 'image/png')).toBe(bytes);
    expect(stampProvenance(bytes, 'image/gif')).toBe(bytes);
  });

  it('escapes XML in the creator tool and keywords', () => {
    const packet = createXmpPacket({ creatorTool: 'A & B', keywords: ['<tag>'] });
    expect(packet).toContain('A &amp; B');
    expect(packet).toContain('&lt;tag&gt;');
  });
});

describe('download provenance options', () => {
  it('defaults to trained algorithmic media and carries the timestamp', async () => {
    const { provenanceOptionsFor } = await import('../app/lib/imageDownload');
    const options = provenanceOptionsFor({
      timestamp: '2026-12-12T10:00:00.000Z',
      containsSyntheticPerformer: true,
    });
    expect(options.sourceType).toBe('trainedAlgorithmicMedia');
    expect(options.createDate).toBe('2026-12-12T10:00:00.000Z');
    expect(options.keywords).toContain('contains-synthetic-performer');
  });

  it('honours an explicit composite source type', async () => {
    const { provenanceOptionsFor } = await import('../app/lib/imageDownload');
    const options = provenanceOptionsFor({
      timestamp: '2026-12-12T10:00:00.000Z',
      provenanceKind: 'compositeSynthetic',
    });
    expect(options.sourceType).toBe('compositeSynthetic');
    expect(options.keywords).toEqual([]);
  });
});
