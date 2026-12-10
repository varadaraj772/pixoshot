import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BeforeAfterSlider from '../app/components/editor/BeforeAfterSlider';

describe('BeforeAfterSlider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders nothing when blobs are missing and cleans up object URLs on unmount', () => {
    const createUrlSpy = vi.fn((blob: Blob | MediaSource) => `blob:mock/${(blob as Blob).size}`);
    const revokeUrlSpy = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL: createUrlSpy, revokeObjectURL: revokeUrlSpy });

    const { rerender, unmount } = render(
      <BeforeAfterSlider beforeBlob={null} afterBlob={null} />
    );
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();

    const beforeBlob = new Blob([new Uint8Array([1, 2])], { type: 'image/png' });
    const afterBlob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' });

    rerender(
      <BeforeAfterSlider
        beforeBlob={beforeBlob}
        afterBlob={afterBlob}
        beforeLabel="Raw Photo"
        afterLabel="Studio Edit"
      />
    );

    expect(screen.getByAltText('Raw Photo')).toBeInTheDocument();
    expect(screen.getByAltText('Studio Edit')).toBeInTheDocument();

    const slider = screen.getByRole('slider', { name: /comparison slider/i });
    expect(slider).toHaveValue('50');

    // Keyboard / range change updates position and clamps boundaries
    fireEvent.change(slider, { target: { value: '80' } });
    expect(slider).toHaveValue('80');

    // Pointer interaction updates position
    const container = screen.getByAltText('Studio Edit').parentElement as HTMLElement;
    container.setPointerCapture = vi.fn();
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: 200,
      top: 0,
      right: 200,
      bottom: 200,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(container, { clientX: 50, pointerId: 1 });
    expect(slider).toHaveValue('25');

    fireEvent.pointerMove(container, { clientX: 300, pointerId: 1 });
    expect(slider).toHaveValue('100');

    fireEvent.pointerUp(container, { pointerId: 1 });

    unmount();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock/2');
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock/4');
  });
});
