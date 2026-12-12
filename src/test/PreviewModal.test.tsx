import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PreviewModal from '../app/components/PreviewModal';
import type { GeneratedImageRecord } from '../types/images';

const baseImage: GeneratedImageRecord = {
  id: 'preview_blob',
  blob: new Blob(['bytes'], { type: 'image/png' }),
  thumbUrl: 'data:image/jpeg;base64,AAAA',
  template: 'Amazon Main',
  resolution: '2000x2000',
  aspectRatio: '1:1',
  isFavorite: false,
  timestamp: '2026-01-01T00:00:00.000Z',
  exportName: 'bottle_amazon_main.jpg',
};

describe('PreviewModal', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-image');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Blob-backed images through an object URL', () => {
    render(<PreviewModal image={baseImage} onClose={() => {}} />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName(/Preview bottle|Preview Amazon Main/);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:preview-image');
  });

  it('closes on Escape and downloads on D', async () => {
    const onClose = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<PreviewModal image={baseImage} onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'd' });
    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('falls back to the legacy URL when no Blob is stored', () => {
    vi.restoreAllMocks();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:unused');
    render(
      <PreviewModal
        image={{ ...baseImage, blob: undefined, url: 'data:image/png;base64,AAAA' }}
        onClose={() => {}}
      />
    );
    expect(screen.getByRole('img')).toHaveAttribute('src', 'data:image/png;base64,AAAA');
  });
});

describe('PreviewModal AI disclosure controls', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-image');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists the provenance type and synthetic-person tag', () => {
    const onUpdate = vi.fn();
    render(<PreviewModal image={baseImage} onClose={() => {}} onUpdate={onUpdate} />);

    fireEvent.change(screen.getByLabelText('Source type'), {
      target: { value: 'compositeSynthetic' },
    });
    expect(onUpdate).toHaveBeenCalledWith({ provenanceKind: 'compositeSynthetic' });

    fireEvent.click(screen.getByLabelText(/Contains an AI-generated person/i));
    expect(onUpdate).toHaveBeenCalledWith({ containsSyntheticPerformer: true });
  });
});
