// @vitest-environment node
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { OUTPUT_PRESETS, getOutputPreset, LISTING_PACK, SOCIAL_PACK } from '@/app/lib/presets';
import { decodeDataUrl, makeFormatImage, makeWhiteMain } from '@/server/pipeline';
import { auditMarketplaceImage } from '@/server/pipeline/qa';
import { ALLOWED_PRESETS, MARKETPLACE_PRESETS, buildGenerationPrompt } from '@/server/prompts';

const productPhoto = async () =>
  sharp({ create: { width: 900, height: 700, channels: 3, background: { r: 30, g: 40, b: 120 } } })
    .jpeg()
    .toBuffer();

describe('output presets', () => {
  it('registers every preset with the server allow-lists', () => {
    for (const preset of OUTPUT_PRESETS) {
      expect(ALLOWED_PRESETS.has(preset.id)).toBe(true);
      expect(MARKETPLACE_PRESETS.has(preset.id)).toBe(true);
    }
    for (const id of [...LISTING_PACK, ...SOCIAL_PACK]) expect(ALLOWED_PRESETS.has(id)).toBe(true);
  });

  it('makes a white-background main image at the exact size and passes QA', async () => {
    const spec = getOutputPreset('walmart_main')!;
    const result = await makeWhiteMain(await productPhoto(), {
      size: spec.width,
      maxBytes: spec.maxBytes,
      mode: spec.id,
    });
    expect(result.width).toBe(2000);
    expect(result.height).toBe(2000);
    const qa = await auditMarketplaceImage(decodeDataUrl(result.data_url), 'walmart_main');
    expect(qa?.checks.find((c) => c.id === 'dimensions')?.passed).toBe(true);
    expect(qa?.checks.find((c) => c.id === 'pure_white_border')?.passed).toBe(true);
    expect(qa?.checks.find((c) => c.id === 'file_size')?.passed).toBe(true);
  });

  it.each(['social_feed', 'social_story', 'pinterest_pin', 'web_banner', 'etsy_listing'])(
    'crops %s to its exact pixel size',
    async (id) => {
      const spec = getOutputPreset(id)!;
      const result = await makeFormatImage(await productPhoto(), {
        width: spec.width,
        height: spec.height,
        maxBytes: spec.maxBytes,
        mode: id,
      });
      expect([result.width, result.height]).toEqual([spec.width, spec.height]);
      const qa = await auditMarketplaceImage(decodeDataUrl(result.data_url), id);
      expect(qa?.passed).toBe(true);
      expect(qa?.checks.some((c) => c.id === 'pure_white_border')).toBe(false);
    },
  );

  it('builds scene and white-background prompts per preset', () => {
    const base = { templateId: '', useCustomPrompt: false, backgroundColor: 'white', quality: 'high' };
    const story = buildGenerationPrompt({ ...base, preset: 'social_story', aspectRatio: '9:16', resolution: '2K' });
    expect(story.templateName).toBe('Story / Reel');
    expect(story.prompt).toContain('9:16');
    expect(story.prompt).toContain('captions');
    const ebay = buildGenerationPrompt({ ...base, preset: 'ebay_main', aspectRatio: '1:1', resolution: '2K' });
    expect(ebay.prompt).toContain('pure white');
  });
});
