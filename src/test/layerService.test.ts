import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../app/lib/dexie';
import {
  buildZipArchive,
  compositeLayersToPng,
  decomposeSessionImage,
  deleteSessionLayer,
  exportLayerProjectZip,
  getSessionLayers,
  renameSessionLayer,
  reorderSessionLayers,
  sanitizeZipEntryName,
  updateLayerVisibility,
} from '../app/services/layerService';
import type { SessionLayer } from '../types/layers';
import type { EditingSession } from '../types/sessions';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeSession(): EditingSession {
  return {
    id: 'sess_layer_1',
    title: 'Layer Test Session',
    providerId: 'gemini',
    modelId: 'nano-banana-3',
    createdAt: 1000,
    updatedAt: 1000,
    currentInteractionId: null,
    activeImageId: 'img_orig_1',
    originalImageId: 'img_orig_1',
    profileId: null,
    status: 'active',
  };
}

describe('layerService & Dexie v3 migration', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.close();
  });

  it('migrates Dexie v2 records safely to v3 with sessionLayers', async () => {
    await db.close();
    await Dexie.delete('PixoshotDB');

    const v2 = new Dexie('PixoshotDB');
    v2.version(1).stores({ images: 'id, createdAt' });
    v2.version(2).stores({
      images: 'id, createdAt',
      editingSessions: 'id, updatedAt, status',
      editingTurns: 'id, sessionId, sequenceNumber',
      sessionImages: 'id, sessionId, turnId, createdAt',
      productProfiles: 'id, updatedAt',
      profileImages: 'id, profileId, order',
    });
    await v2.open();
    await v2.table('images').put({
      id: 'legacy_v2_img',
      url: TINY_PNG_DATA_URL,
      createdAt: 500,
      timestamp: '2026-01-01T00:00:00Z',
    });
    v2.close();

    await db.open();
    const preserved = await db.images.get('legacy_v2_img');
    expect(preserved?.id).toBe('legacy_v2_img');
    expect(db.sessionLayers).toBeDefined();
  });

  it('persists decomposed layers as Blobs and supports CRUD without deleting source image', async () => {
    const session = makeSession();
    await db.editingSessions.put(session);
    const sourceBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    await db.sessionImages.put({
      id: 'img_orig_1',
      sessionId: session.id,
      turnId: null,
      blob: sourceBlob,
      mimeType: 'image/png',
      width: 64,
      height: 64,
      createdAt: 1000,
      role: 'original',
      name: 'orig.png',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          session_id: session.id,
          decomposition_id: 'decomp_test_1',
          interaction_id: 'inter_decomp_1',
          model_id: 'nano-banana-3',
          provider: 'gemini',
          canvas_width: 64,
          canvas_height: 64,
          alignment_guaranteed: true,
          alignment_note: 'All layers share 64x64.',
          output_text: null,
          layers: [
            {
              id: 'layer_0',
              name: 'Background',
              order: 0,
              url: TINY_PNG_DATA_URL,
              mime_type: 'image/png',
              width: 64,
              height: 64,
              has_alpha: false,
              offset_x: 0,
              offset_y: 0,
              alignment_mode: 'full_canvas_registered',
            },
            {
              id: 'layer_1',
              name: 'Bottle',
              order: 1,
              url: TINY_PNG_DATA_URL,
              mime_type: 'image/png',
              width: 64,
              height: 64,
              has_alpha: true,
              offset_x: 0,
              offset_y: 0,
              alignment_mode: 'full_canvas_registered',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await decomposeSessionImage({
      session,
      sourceImageId: 'img_orig_1',
      sourceBlob,
    });

    expect(res.layers).toHaveLength(2);
    expect(res.layers[1]?.blob).toBeInstanceOf(Blob);

    // Visibility, rename, reorder
    const id0 = res.layers[0]!.id;
    const id1 = res.layers[1]!.id;
    await updateLayerVisibility(id1, false);
    await renameSessionLayer(id1, 'Glass Bottle');
    await reorderSessionLayers([id1, id0]);

    const recovered = await getSessionLayers(session.id);
    expect(recovered[0]?.id).toBe(id1);
    expect(recovered[0]?.name).toBe('Glass Bottle');
    expect(recovered[0]?.visible).toBe(false);
    expect(recovered[1]?.id).toBe(id0);

    // Delete one layer: original source image and remaining layer stay intact
    await deleteSessionLayer(id1);
    const afterDelete = await getSessionLayers(session.id);
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0]?.id).toBe(id0);
    const orig = await db.sessionImages.get('img_orig_1');
    expect(orig).toBeDefined();
  });

  it('builds a valid ZIP archive with manifest and layer PNGs', async () => {
    const simpleZip = buildZipArchive([
      { name: 'hello.txt', data: new TextEncoder().encode('world') },
    ]);
    const bytes = new Uint8Array(await simpleZip.arrayBuffer());
    // Standard PK\x03\x04 local file header
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const session = makeSession();
    const layerBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    const zipBlob = await exportLayerProjectZip({
      sessionId: session.id,
      layers: [
        {
          id: 'l0',
          sessionId: session.id,
          sourceImageId: 'img_orig_1',
          decompositionId: 'decomp_1',
          name: 'Background',
          order: 0,
          visible: true,
          blob: layerBlob,
          mimeType: 'image/png',
          metadata: {
            width: 64,
            height: 64,
            hasAlpha: false,
            offsetX: 0,
            offsetY: 0,
            alignmentMode: 'full_canvas_registered',
          },
          canvasWidth: 64,
          canvasHeight: 64,
          alignmentGuaranteed: true,
          alignmentNote: 'Aligned',
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      sourceBlob: layerBlob,
      compositionBlob: layerBlob,
      canvasWidth: 64,
      canvasHeight: 64,
    });
    expect(zipBlob.type).toBe('application/zip');
    expect(zipBlob.size).toBeGreaterThan(100);
  });

  it('rejects ZIP path traversal, absolute paths, drive letters, null bytes, and duplicates', () => {
    const seen = new Set<string>();
    expect(sanitizeZipEntryName('layers/00-bg.png', seen)).toBe('layers/00-bg.png');
    expect(() => sanitizeZipEntryName('layers/00-bg.png', seen)).toThrow(/Duplicate/);
    expect(() => sanitizeZipEntryName('../etc/passwd')).toThrow(/invalid path/);
    expect(() => sanitizeZipEntryName('a\\..\\b.png')).toThrow(/invalid path/);
    expect(() => sanitizeZipEntryName('/etc/passwd')).toThrow(/relative path/);
    expect(() => sanitizeZipEntryName('C:\\Windows\\win.ini')).toThrow(/relative path/);
    expect(() => sanitizeZipEntryName('bad\0name.png')).toThrow(/null byte/);
    expect(() => sanitizeZipEntryName('')).toThrow(/non-empty/);
  });

  it('preserves existing layers on failed decomposition and recovers state after reopen', async () => {
    const session = makeSession();
    await db.editingSessions.put(session);
    const existingBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    const existingLayer: SessionLayer = {
      id: 'lyr_keep',
      sessionId: session.id,
      sourceImageId: 'img_orig_1',
      decompositionId: 'decomp_keep',
      name: 'Kept Layer',
      order: 0,
      visible: false,
      blob: existingBlob,
      mimeType: 'image/png',
      metadata: {
        width: 64,
        height: 64,
        hasAlpha: false,
        offsetX: 0,
        offsetY: 0,
        alignmentMode: 'full_canvas_registered',
      },
      canvasWidth: 64,
      canvasHeight: 64,
      alignmentGuaranteed: false,
      alignmentNote: 'Inferred',
      createdAt: 1000,
      updatedAt: 1000,
    };
    await db.sessionLayers.put(existingLayer);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Provider error' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await expect(
      decomposeSessionImage({
        session,
        sourceImageId: 'img_orig_1',
        sourceBlob: existingBlob,
      })
    ).rejects.toThrow('Provider error');

    // Simulate reload: close and reopen Dexie
    await db.close();
    await db.open();
    const recovered = await getSessionLayers(session.id);
    expect(recovered).toHaveLength(1);
    expect(recovered[0]?.id).toBe('lyr_keep');
    expect(recovered[0]?.visible).toBe(false);
    expect(recovered[0]?.name).toBe('Kept Layer');
  });

  it('composites visible layers bottom-to-top with exact offsets and revokes object URLs', async () => {
    const blob0 = new Blob([new Uint8Array([1])], { type: 'image/png' });
    const blob1 = new Blob([new Uint8Array([2])], { type: 'image/png' });
    const blob2 = new Blob([new Uint8Array([3])], { type: 'image/png' });

    const urlMap = new Map<string, Blob>();
    let seq = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b: Blob | MediaSource) => {
      const url = `blob:comp-${++seq}`;
      if (b instanceof Blob) urlMap.set(url, b);
      return url;
    });
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const OriginalImage = globalThis.Image;
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private _src = '';
      set src(val: string) {
        this._src = val;
        queueMicrotask(() => this.onload?.());
      }
      get src() {
        return this._src;
      }
    }
    vi.stubGlobal('Image', MockImage);

    const drawCalls: Array<{ src: string; x: number; y: number; w: number; h: number }> = [];
    const mockCtx: Partial<CanvasRenderingContext2D> = {
      clearRect: vi.fn(),
      drawImage: vi.fn((img: CanvasImageSource, dx: number, dy: number, dw?: number, dh?: number) => {
        const src = 'src' in img && typeof img.src === 'string' ? img.src : '';
        drawCalls.push({ src, x: dx, y: dy, w: dw ?? 0, h: dh ?? 0 });
      }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => mockCtx as CanvasRenderingContext2D
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }));
    });

    const baseLayer = (id: string, order: number, visible: boolean, blob: Blob, ox = 0, oy = 0, w = 128, h = 128): SessionLayer => ({
      id,
      sessionId: 'sess_c',
      sourceImageId: 'img_c',
      decompositionId: 'decomp_c',
      name: id,
      order,
      visible,
      blob,
      mimeType: 'image/png',
      metadata: {
        width: w,
        height: h,
        hasAlpha: order > 0,
        offsetX: ox,
        offsetY: oy,
        alignmentMode: 'explicit_offset',
      },
      canvasWidth: 128,
      canvasHeight: 128,
      alignmentGuaranteed: true,
      alignmentNote: 'Offsets',
      createdAt: 1000,
      updatedAt: 1000,
    });

    const out = await compositeLayersToPng(
      [
        baseLayer('top', 2, true, blob2, 16, 24, 32, 48),
        baseLayer('hidden', 1, false, blob1, 0, 0, 128, 128),
        baseLayer('bg', 0, true, blob0, 0, 0, 128, 128),
      ],
      128,
      128
    );

    expect(out.type).toBe('image/png');
    // Only visible layers drawn, strictly in order 0 -> 2, with exact offsets & native dimensions
    expect(drawCalls).toHaveLength(2);
    expect(urlMap.get(drawCalls[0]!.src)).toBe(blob0);
    expect(drawCalls[0]).toMatchObject({ x: 0, y: 0, w: 128, h: 128 });
    expect(urlMap.get(drawCalls[1]!.src)).toBe(blob2);
    expect(drawCalls[1]).toMatchObject({ x: 16, y: 24, w: 32, h: 48 });
    expect(revokeSpy).toHaveBeenCalledTimes(2);

    vi.stubGlobal('Image', OriginalImage);
  });
});
