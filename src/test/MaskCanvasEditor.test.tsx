import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MaskCanvasEditor from '../app/components/editor/MaskCanvasEditor';
import EditingSessionPanel from '../app/components/editor/EditingSessionPanel';
import type { ModelDefinition } from '../types/providers';

const NB3_MASK_MODEL: ModelDefinition = {
  id: 'nano-banana-3',
  provider: 'gemini',
  api_model_id: 'gemini-nano-banana-3',
  name: 'Nano Banana 3',
  description: 'Flagship Gemini 3 image model',
  capabilities: ['image_generation', 'image_editing', 'transparency', 'binary_mask', 'soft_mask'],
  supported_resolutions: ['1K', '2K', '4K'],
  supported_aspect_ratios: ['1:1'],
  max_reference_images: 14,
  supports_transparency: true,
  supports_image_editing: true,
  supports_multi_turn: true,
  supports_binary_mask: true,
  supports_soft_mask: true,
  max_mask_resolution: '2K',
  max_mask_pixels: 4_200_000,
  status: 'available',
};

const MULTI_TURN_NO_MASK_MODEL: ModelDefinition = {
  ...NB3_MASK_MODEL,
  id: 'gemini-no-mask',
  supports_transparency: false,
  supports_binary_mask: false,
  supports_soft_mask: false,
};

function makeTestPngBlob(): Blob {
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], {
    type: 'image/png',
  });
}

describe('MaskCanvasEditor', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-mask-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const mockCtx: Partial<CanvasRenderingContext2D> = {
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      getImageData: vi.fn(
        (): ImageData => ({
          data: new Uint8ClampedArray([255, 255, 255, 255]),
          width: 1,
          height: 1,
          colorSpace: 'srgb',
        })
      ),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () => mockCtx as CanvasRenderingContext2D
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => {
      cb(makeTestPngBlob());
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('supports drawing, undo, redo, clear, and local PNG export without API keys', async () => {
    const user = userEvent.setup();
    const onMaskChange = vi.fn();
    const blob = makeTestPngBlob();

    const { unmount } = render(
      <MaskCanvasEditor
        imageBlob={blob}
        imageName="product.jpg"
        mode="binary"
        onMaskChange={onMaskChange}
      />
    );

    const canvas = screen.getByLabelText('Binary mask canvas');
    expect(screen.getByRole('button', { name: /Download mask PNG/i })).toBeDisabled();

    // Draw a stroke
    fireEvent.pointerDown(canvas, { clientX: 20, clientY: 20, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 40, clientY: 40, pointerId: 1 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });

    await waitFor(() => {
      expect(onMaskChange).toHaveBeenLastCalledWith(expect.any(Blob), true);
    });

    const exportBtn = screen.getByRole('button', { name: /Download mask PNG/i });
    expect(exportBtn).toBeEnabled();

    // Local export works without any API key
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(exportBtn);
    await waitFor(() => {
      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    // Undo clears the stroke
    await user.click(screen.getByRole('button', { name: /Undo stroke/i }));
    await waitFor(() => {
      expect(onMaskChange).toHaveBeenLastCalledWith(null, false);
    });

    // Redo restores the stroke
    await user.click(screen.getByRole('button', { name: /Redo stroke/i }));
    await waitFor(() => {
      expect(onMaskChange).toHaveBeenLastCalledWith(expect.any(Blob), true);
    });

    // Clear removes all strokes
    await user.click(screen.getByRole('button', { name: /Clear mask/i }));
    await waitFor(() => {
      expect(onMaskChange).toHaveBeenLastCalledWith(null, false);
    });

    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-mask-url');
  });

  it('shows color swatches in visual_annotation mode', () => {
    const onMaskChange = vi.fn();
    render(
      <MaskCanvasEditor
        imageBlob={makeTestPngBlob()}
        mode="visual_annotation"
        onMaskChange={onMaskChange}
      />
    );

    expect(screen.getByLabelText('Visual annotation canvas')).toBeInTheDocument();
    expect(screen.getByLabelText('Annotation color')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Color Red' })).toBeInTheDocument();
  });
});

describe('EditingSessionPanel mask & transparency gating', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-panel-url');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          session: {
            id: 'sess_mask_1',
            title: 'Edit: bottle.png',
            model_id: 'nano-banana-3',
            provider: 'gemini',
            supports_multi_turn: true,
            max_reference_images: 14,
            status: 'active',
            created_at: new Date().toISOString(),
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exposes Binary Mask, Visual Annotation, and Transparent PNG when model supports them', async () => {
    const user = userEvent.setup();
    const initialFile = new File([makeTestPngBlob()], 'bottle.png', { type: 'image/png' });

    render(
      <EditingSessionPanel
        activeModel={NB3_MASK_MODEL}
        settings={{ aspectRatio: '1:1', resolution: '2K' }}
        initialFile={initialFile}
      />
    );

    await user.click(screen.getByRole('button', { name: /New session/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Binary Mask' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Visual Annotation' })).toBeInTheDocument();
      expect(screen.getByLabelText(/Transparent PNG/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Binary Mask' }));
    expect(screen.getByLabelText('Binary mask canvas')).toBeInTheDocument();
  });

  it('hides mask & transparency controls when model does not support them', async () => {
    const user = userEvent.setup();
    const initialFile = new File([makeTestPngBlob()], 'bottle.png', { type: 'image/png' });

    render(
      <EditingSessionPanel
        activeModel={MULTI_TURN_NO_MASK_MODEL}
        settings={{ aspectRatio: '1:1', resolution: '1K' }}
        initialFile={initialFile}
      />
    );

    await user.click(screen.getByRole('button', { name: /New session/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Describe the edit/i)).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Binary Mask' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Visual Annotation' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Transparent PNG/i)).not.toBeInTheDocument();
  });
});
