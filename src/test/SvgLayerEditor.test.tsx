import Dexie from 'dexie';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SvgLayerEditor from '../app/components/layers/SvgLayerEditor';
import { db } from '../app/lib/dexie';
import {
  applySvgLayerRename,
  applySvgLayerReorder,
  applySvgLayerTransform,
  applySvgLayerVisibility,
  applySvgTextUpdate,
  generateSvgLayers,
  getSvgProjectForSession,
  parseSvgDocument,
  renderSvgToPngBlob,
} from '../app/services/svgService';
import type { EditingSession } from '../types/sessions';

const SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">' +
  '<g id="bg-group"><rect x="0" y="0" width="512" height="512" fill="#f4f4f5" /></g>' +
  '<text id="headline" x="256" y="256" font-size="36" fill="#18181b" text-anchor="middle">ROAST</text>' +
  '</svg>';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeSession(): EditingSession {
  return {
    id: 'sess_svg_1',
    title: 'SVG Session',
    providerId: 'gemini',
    modelId: 'nano-banana-3',
    createdAt: 1000,
    updatedAt: 1000,
    currentInteractionId: null,
    activeImageId: null,
    originalImageId: null,
    profileId: null,
    status: 'active',
  };
}

describe('svgService & Dexie v4 migration', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.close();
  });

  it('migrates Dexie v3 records safely to v4 with svgProjects', async () => {
    await db.close();
    await Dexie.delete('PixoshotDB');

    const v3 = new Dexie('PixoshotDB');
    v3.version(1).stores({ images: 'id, createdAt' });
    v3.version(2).stores({
      images: 'id, createdAt',
      editingSessions: 'id, updatedAt, status',
      editingTurns: 'id, sessionId, sequenceNumber',
      sessionImages: 'id, sessionId, turnId, createdAt',
      productProfiles: 'id, updatedAt',
      profileImages: 'id, profileId, order',
    });
    v3.version(3).stores({
      images: 'id, createdAt',
      editingSessions: 'id, updatedAt, status',
      editingTurns: 'id, sessionId, sequenceNumber',
      sessionImages: 'id, sessionId, turnId, createdAt',
      sessionLayers: 'id, sessionId, sourceImageId, decompositionId, order, createdAt',
      productProfiles: 'id, updatedAt',
      profileImages: 'id, profileId, order',
    });
    await v3.open();
    await v3.table('images').put({
      id: 'legacy_v3_img',
      url: TINY_PNG_DATA_URL,
      createdAt: 500,
      timestamp: '2026-01-01T00:00:00Z',
    });
    v3.close();

    await db.open();
    expect((await db.images.get('legacy_v3_img'))?.id).toBe('legacy_v3_img');
    expect(db.svgProjects).toBeDefined();
  });

  it('parses, mutates, and rejects malformed SVG XML safely', () => {
    const parsed = parseSvgDocument(SAMPLE_SVG);
    expect(parsed.layers).toHaveLength(2);
    expect(parsed.textNodes).toHaveLength(1);
    expect(parsed.textNodes[0]?.text).toBe('ROAST');

    const hidden = applySvgLayerVisibility(SAMPLE_SVG, 'bg-group', false);
    expect(parseSvgDocument(hidden).layers[0]?.visible).toBe(false);

    const renamed = applySvgLayerRename(SAMPLE_SVG, 'bg-group', 'Backdrop');
    expect(parseSvgDocument(renamed).layers[0]?.name).toBe('Backdrop');

    const reordered = applySvgLayerReorder(SAMPLE_SVG, 0, 1);
    expect(parseSvgDocument(reordered).layers[0]?.id).toBe('headline');

    const transformed = applySvgLayerTransform(SAMPLE_SVG, 'bg-group', 12, -8, 1.5);
    expect(parseSvgDocument(transformed).layers[0]).toMatchObject({
      translateX: 12,
      translateY: -8,
      scale: 1.5,
    });

    const editedText = applySvgTextUpdate(SAMPLE_SVG, 'headline', {
      text: 'ESPRESSO',
      fontSize: '48',
      fill: '#ff0000',
      textAnchor: 'end',
    });
    expect(parseSvgDocument(editedText).textNodes[0]).toMatchObject({
      text: 'ESPRESSO',
      fontSize: '48',
      fill: '#ff0000',
      textAnchor: 'end',
    });

    expect(() => parseSvgDocument('<svg><broken></svg>')).toThrow(/malformed/i);
  });

  it('persists SVG project in Dexie and preserves existing data on failed generation', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          svg_id: 'svg_1',
          model_id: 'nano-banana-3',
          provider: 'gemini',
          svg: SAMPLE_SVG,
          png_preview_url: TINY_PNG_DATA_URL,
          width: 512,
          height: 512,
          view_box: '0 0 512 512',
          layers: [],
          warnings: [],
          output_text: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const created = await generateSvgLayers({
      sessionId: 'sess_svg_1',
      modelId: 'nano-banana-3',
      providerId: 'gemini',
      resolution: '2K',
      aspectRatio: '1:1',
      prompt: 'Coffee badge',
    });
    expect(created.originalSvgBlob).toBeInstanceOf(Blob);
    expect(created.pngPreviewBlob).toBeInstanceOf(Blob);

    // Failed subsequent generation must not delete existing project
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Timeout' }), {
        status: 504,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    await expect(
      generateSvgLayers({
        sessionId: 'sess_svg_1',
        modelId: 'nano-banana-3',
        providerId: 'gemini',
        resolution: '2K',
        aspectRatio: '1:1',
        prompt: 'Retry',
      })
    ).rejects.toThrow('Timeout');

    const recovered = await getSvgProjectForSession('sess_svg_1');
    expect(recovered?.id).toBe(created.id);
  });

  it('renders SVG to PNG Blob and revokes object URL', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:svg-render');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const OriginalImage = globalThis.Image;
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', MockImage);

    const mockCtx: Partial<CanvasRenderingContext2D> = {
      clearRect: vi.fn(),
      drawImage: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => mockCtx as CanvasRenderingContext2D
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }));
    });

    const pngBlob = await renderSvgToPngBlob(SAMPLE_SVG, 512, 512);
    expect(pngBlob.type).toBe('image/png');
    expect(revokeSpy).toHaveBeenCalledWith('blob:svg-render');
    vi.stubGlobal('Image', OriginalImage);
  });
});

describe('SvgLayerEditor', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    let seq = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:svg-ui-${++seq}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.close();
  });

  it('recovers persisted SVG, supports text/layer edits, undo/redo, preview toggle, and export offline', async () => {
    const user = userEvent.setup();
    const svgBlob = new Blob([SAMPLE_SVG], { type: 'image/svg+xml' });
    const pngBlob = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

    await db.svgProjects.put({
      id: 'svgproj_1',
      sessionId: 'sess_svg_1',
      sourceImageId: null,
      modelId: 'nano-banana-3',
      provider: 'gemini',
      resolution: '2K',
      originalSvgBlob: svgBlob,
      editedSvgBlob: svgBlob,
      pngPreviewBlob: pngBlob,
      width: 512,
      height: 512,
      viewBox: '0 0 512 512',
      warnings: [],
      createdAt: 1000,
      updatedAt: 1000,
    });

    render(
      <SvgLayerEditor
        session={makeSession()}
        sourceImage={null}
        settings={{ aspectRatio: '1:1', resolution: '2K' }}
        supportsSvgLayering={true}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('sanitized-svg-preview')).toBeInTheDocument();
      expect(screen.getByTestId('svg-layer-row-bg-group')).toBeInTheDocument();
    });

    // Edit text content locally without API call
    const textInput = screen.getByLabelText('Text content for headline');
    fireEvent.change(textInput, { target: { value: 'LATTE' } });
    await waitFor(() => {
      expect(screen.getByLabelText('Text content for headline')).toHaveValue('LATTE');
    });

    // Undo restores ROAST, Redo restores LATTE
    await user.click(screen.getByRole('button', { name: 'Undo SVG edit' }));
    expect(screen.getByLabelText('Text content for headline')).toHaveValue('ROAST');
    await user.click(screen.getByRole('button', { name: 'Redo SVG edit' }));
    expect(screen.getByLabelText('Text content for headline')).toHaveValue('LATTE');

    // Toggle to PNG preview and back without losing edits
    await user.click(screen.getByRole('button', { name: 'PNG Preview' }));
    expect(screen.getByAltText('Flattened PNG preview')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Live SVG' }));
    expect(screen.getByLabelText('Text content for headline')).toHaveValue('LATTE');

    // Verify persisted in Dexie
    const saved = await getSvgProjectForSession('sess_svg_1');
    const savedText = await saved?.editedSvgBlob.text();
    expect(savedText).toContain('LATTE');

    // Export SVG offline
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: /Export SVG/i }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });
});
