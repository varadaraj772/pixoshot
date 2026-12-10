import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db } from '../app/lib/dexie';
import { deleteSessionLayer, getSessionLayers } from '../app/services/layerService';
import { deleteSvgProject, getSvgProjectForSession, saveEditedSvgText } from '../app/services/svgService';
import type { SessionLayer } from '../types/layers';
import type { EditingSession, SessionImage } from '../types/sessions';
import type { SvgProjectRecord } from '../types/svg';

const SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">' +
  '<text id="t1" x="10" y="20">HELLO</text></svg>';

describe('Cross-feature Dexie isolation & recovery integration', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    await db.close();
  });

  it('isolates multiple sessions and preserves unrelated assets on project/layer deletion', async () => {
    const pngBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
    const svgBlob = new Blob([SAMPLE_SVG], { type: 'image/svg+xml' });

    const sessA: EditingSession = {
      id: 'sess_A',
      title: 'Session A',
      providerId: 'gemini',
      modelId: 'nano-banana-3',
      createdAt: 1000,
      updatedAt: 1000,
      currentInteractionId: null,
      activeImageId: 'img_A',
      originalImageId: 'img_A',
      profileId: null,
      status: 'active',
    };
    const sessB: EditingSession = {
      ...sessA,
      id: 'sess_B',
      title: 'Session B',
      activeImageId: 'img_B',
      originalImageId: 'img_B',
    };
    await db.editingSessions.bulkPut([sessA, sessB]);

    const imgA: SessionImage = {
      id: 'img_A',
      sessionId: 'sess_A',
      turnId: null,
      blob: pngBlob,
      mimeType: 'image/png',
      width: 128,
      height: 128,
      createdAt: 1000,
      role: 'original',
      name: 'a.png',
    };
    const imgB: SessionImage = { ...imgA, id: 'img_B', sessionId: 'sess_B', name: 'b.png' };
    await db.sessionImages.bulkPut([imgA, imgB]);

    const layerA: SessionLayer = {
      id: 'layer_A0',
      sessionId: 'sess_A',
      sourceImageId: 'img_A',
      decompositionId: 'decomp_A',
      name: 'BG A',
      order: 0,
      visible: true,
      blob: pngBlob,
      mimeType: 'image/png',
      metadata: {
        width: 128,
        height: 128,
        hasAlpha: false,
        offsetX: 0,
        offsetY: 0,
        alignmentMode: 'full_canvas_registered',
      },
      canvasWidth: 128,
      canvasHeight: 128,
      alignmentGuaranteed: false,
      alignmentNote: 'Inferred',
      createdAt: 1000,
      updatedAt: 1000,
    };
    const layerB: SessionLayer = { ...layerA, id: 'layer_B0', sessionId: 'sess_B', sourceImageId: 'img_B' };
    await db.sessionLayers.bulkPut([layerA, layerB]);

    const svgA: SvgProjectRecord = {
      id: 'svg_A',
      sessionId: 'sess_A',
      sourceImageId: 'img_A',
      modelId: 'nano-banana-3',
      provider: 'gemini',
      resolution: '2K',
      originalSvgBlob: svgBlob,
      editedSvgBlob: svgBlob,
      pngPreviewBlob: pngBlob,
      width: 128,
      height: 128,
      viewBox: '0 0 128 128',
      warnings: [],
      createdAt: 1000,
      updatedAt: 1000,
    };
    const svgB: SvgProjectRecord = { ...svgA, id: 'svg_B', sessionId: 'sess_B', sourceImageId: 'img_B' };
    await db.svgProjects.bulkPut([svgA, svgB]);

    // Delete SVG project A -> raster layers and source image for A & B stay intact
    await deleteSvgProject('svg_A');
    expect(await getSvgProjectForSession('sess_A')).toBeNull();
    expect(await getSvgProjectForSession('sess_B')).not.toBeNull();
    expect(await getSessionLayers('sess_A')).toHaveLength(1);
    expect(await db.sessionImages.get('img_A')).toBeDefined();

    // Delete raster layer A0 -> source image img_A and session B remain intact
    await deleteSessionLayer('layer_A0');
    expect(await getSessionLayers('sess_A')).toHaveLength(0);
    expect(await getSessionLayers('sess_B')).toHaveLength(1);
    expect(await db.sessionImages.get('img_A')).toBeDefined();

    // Failed save surfaces an error instead of silently succeeding
    await expect(saveEditedSvgText('svg_nonexistent', SAMPLE_SVG)).rejects.toThrow(
      /not found/i
    );
  });
});
