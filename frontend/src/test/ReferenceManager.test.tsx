import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReferenceManager from '../app/components/references/ReferenceManager';
import type { ReferenceImage } from '../types/productProfiles';

describe('ReferenceManager', () => {
  it('renders empty state, adds, reorders, removes references, and enforces limits', async () => {
    const user = userEvent.setup();
    let currentRefs: ReferenceImage[] = [];
    const onChange = vi.fn((next: ReferenceImage[]) => {
      currentRefs = next;
    });

    const { rerender } = render(
      <ReferenceManager
        references={currentRefs}
        onChange={onChange}
        maxReferences={2}
        selectedProfileId={null}
        onSelectProfile={vi.fn()}
      />
    );

    expect(screen.getByText(/Add multiple angles/i)).toBeInTheDocument();

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file1 = new File([new Uint8Array([1, 2])], 'front.png', { type: 'image/png' });
    const file2 = new File([new Uint8Array([3, 4])], 'back.png', { type: 'image/png' });

    await user.upload(input, [file1, file2]);
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledTimes(1);
    });
    expect(currentRefs.map((r) => r.name)).toEqual(['front.png', 'back.png']);

    rerender(
      <ReferenceManager
        references={currentRefs}
        onChange={onChange}
        maxReferences={2}
        selectedProfileId={null}
        onSelectProfile={vi.fn()}
      />
    );

    expect(screen.getByText('(2/2)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add ref/i })).toBeDisabled();

    // Reorder: move second item left
    const moveLeftButtons = screen.getAllByRole('button', { name: /move reference left/i });
    await user.click(moveLeftButtons[1]!);
    expect(currentRefs.map((r) => r.name)).toEqual(['back.png', 'front.png']);

    // Remove first item
    rerender(
      <ReferenceManager
        references={currentRefs}
        onChange={onChange}
        maxReferences={2}
        selectedProfileId={null}
        onSelectProfile={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: /remove back\.png/i }));
    expect(currentRefs.map((r) => r.name)).toEqual(['front.png']);
  });

  it('shows validation error for unsupported MIME types and oversized files', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <ReferenceManager
        references={[]}
        onChange={onChange}
        maxReferences={5}
        selectedProfileId={null}
        onSelectProfile={vi.fn()}
      />
    );

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    // Remove accept restriction in jsdom to simulate dropping an invalid file
    input.removeAttribute('accept');
    const badFile = new File([new Uint8Array([1])], 'notes.txt', { type: 'text/plain' });
    await user.upload(input, badFile);

    expect(await screen.findByText(/Unsupported file type/i)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    const hugeFile = new File([new Uint8Array([1])], 'huge.png', { type: 'image/png' });
    Object.defineProperty(hugeFile, 'size', { value: 25 * 1024 * 1024 });
    await user.upload(input, hugeFile);

    expect(await screen.findByText(/20MB/i)).toBeInTheDocument();
  });

  it('saves, selects, duplicates, and deletes a Product Identity Profile', async () => {
    const user = userEvent.setup();
    const onSelectProfile = vi.fn();
    const onChange = vi.fn();
    const initialRef: ReferenceImage = {
      id: 'ref_1',
      name: 'bottle.png',
      mimeType: 'image/png',
      size: 12,
      blob: new Blob([new Uint8Array([1, 2])], { type: 'image/png' }),
      thumbnailDataUrl: '',
      order: 0,
      createdAt: Date.now(),
    };

    const { rerender } = render(
      <ReferenceManager
        references={[initialRef]}
        onChange={onChange}
        maxReferences={14}
        selectedProfileId={null}
        onSelectProfile={onSelectProfile}
      />
    );

    await user.click(screen.getByRole('button', { name: /save profile/i }));
    await user.type(screen.getByPlaceholderText(/Product name/i), 'Glass Serum');
    await user.click(screen.getByRole('button', { name: /save locally/i }));

    await waitFor(() => {
      expect(onSelectProfile).toHaveBeenCalledTimes(1);
    });
    const savedId = onSelectProfile.mock.calls[0]?.[0] as string;
    expect(savedId).toBeTruthy();

    rerender(
      <ReferenceManager
        references={[initialRef]}
        onChange={onChange}
        maxReferences={14}
        selectedProfileId={savedId}
        onSelectProfile={onSelectProfile}
      />
    );

    const select = screen.getByLabelText(/Load Product Identity Profile/i);
    expect(select).toHaveValue(savedId);

    await user.click(screen.getByTitle('Duplicate profile'));
    await waitFor(() => {
      expect(onSelectProfile).toHaveBeenCalledTimes(2);
    });

    await user.click(screen.getByTitle('Delete profile'));
    await waitFor(() => {
      expect(onSelectProfile).toHaveBeenCalledWith(null);
    });
  });
});
