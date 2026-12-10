import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LayerDecompositionPanel from '../app/components/layers/LayerDecompositionPanel';
import { db } from '../app/lib/dexie';
import type { SessionLayer } from '../types/layers';
import type { EditingSession, SessionImage } from '../types/sessions';

function makeSession(): EditingSession {
  return {
    id: 'sess_ui_layers',
    title: 'UI Layers',
    providerId: 'gemini',
    modelId: 'nano-banana-3',
    createdAt: 1000,
    updatedAt: 1000,
    currentInteractionId: null,
    activeImageId: 'img_1',
    originalImageId: 'img_1',
    profileId: null,
    status: 'active',
  };
}

function makeSourceImage(): SessionImage {
  return {
    id: 'img_1',
    sessionId: 'sess_ui_layers',
    turnId: null,
    blob: new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
    mimeType: 'image/png',
    width: 128,
    height: 128,
    createdAt: 1000,
    role: 'original',
    name: 'source.png',
  };
}

function makeStoredLayer(id: string, name: string, order: number): SessionLayer {
  return {
    id,
    sessionId: 'sess_ui_layers',
    sourceImageId: 'img_1',
    decompositionId: 'decomp_ui',
    name,
    order,
    visible: true,
    blob: new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }),
    mimeType: 'image/png',
    metadata: {
      width: 128,
      height: 128,
      hasAlpha: order > 0,
      offsetX: 0,
      offsetY: 0,
      alignmentMode: 'full_canvas_registered',
    },
    canvasWidth: 128,
    canvasHeight: 128,
    alignmentGuaranteed: true,
    alignmentNote: 'Aligned',
    createdAt: 1000 + order,
    updatedAt: 1000 + order,
  };
}

describe('LayerDecompositionPanel', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    let urlSeq = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:layer-${++urlSeq}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await db.close();
  });

  it('recovers persisted layers locally and supports visibility, reorder, rename, delete, and export without API keys', async () => {
    const user = userEvent.setup();
    await db.sessionLayers.bulkPut([
      makeStoredLayer('lyr_0', 'Background', 0),
      makeStoredLayer('lyr_1', 'Bottle', 1),
    ]);

    render(
      <LayerDecompositionPanel
        session={makeSession()}
        sourceImage={makeSourceImage()}
        settings={{ aspectRatio: '1:1', resolution: '2K' }}
        supportsDecomposition={true}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('layer-row-lyr_0')).toBeInTheDocument();
      expect(screen.getByTestId('layer-row-lyr_1')).toBeInTheDocument();
    });

    // Toggle visibility of Bottle -> only 1 layer rendered in composite preview
    await user.click(screen.getByRole('button', { name: 'Hide Bottle' }));
    await waitFor(() => {
      expect(screen.getByText(/1 rendered/)).toBeInTheDocument();
    });

    // Show Bottle again
    await user.click(screen.getByRole('button', { name: 'Show Bottle' }));
    await waitFor(() => {
      expect(screen.getByText(/2 rendered/)).toBeInTheDocument();
    });

    // Reorder: move Background up (swap 0 and 1)
    await user.click(screen.getByRole('button', { name: 'Move Background up' }));
    await waitFor(async () => {
      const updated = await db.sessionLayers.get('lyr_0');
      expect(updated?.order).toBe(1);
    });

    // Rename Bottle
    await user.click(screen.getByRole('button', { name: 'Rename Bottle' }));
    const input = screen.getByLabelText('Layer name for Bottle');
    await user.clear(input);
    await user.type(input, 'Glass Bottle{Enter}');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Rename Glass Bottle' })).toBeInTheDocument();
    });

    // Open export dialog and export individual layer PNG
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: /Export$/i }));
    expect(screen.getByRole('dialog', { name: 'Export layers' })).toBeInTheDocument();
    await user.click(screen.getByText('Export Selected Layer PNG'));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Close export dialog' }));

    // Delete Glass Bottle
    await user.click(screen.getByRole('button', { name: 'Delete Glass Bottle' }));
    await waitFor(() => {
      expect(screen.queryByTestId('layer-row-lyr_1')).not.toBeInTheDocument();
    });
  });

  it('hides decomposition panel when model does not support it and no layers exist', () => {
    const { container } = render(
      <LayerDecompositionPanel
        session={makeSession()}
        sourceImage={makeSourceImage()}
        settings={{ aspectRatio: '1:1', resolution: '1K' }}
        supportsDecomposition={false}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
