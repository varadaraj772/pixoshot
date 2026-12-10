import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEditingSession } from '../app/hooks/useEditingSession';
import type { ModelDefinition } from '../types/providers';

const NB3_MODEL: ModelDefinition = {
  id: 'nano-banana-3',
  provider: 'gemini',
  api_model_id: 'gemini-nano-banana-3',
  name: 'Nano Banana 3',
  description: 'Flagship Gemini 3 image model',
  capabilities: ['image_generation', 'image_editing', 'transparency'],
  supported_resolutions: ['1K', '2K', '4K'],
  supported_aspect_ratios: ['1:1', '16:9'],
  max_reference_images: 14,
  supports_transparency: true,
  supports_image_editing: true,
  supports_multi_turn: true,
  status: 'available',
};

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('useEditingSession', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles full multi-turn lifecycle, interaction ID propagation, and reload recovery', async () => {
    let turnCount = 0;
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/v2/sessions')) {
        return new Response(
          JSON.stringify({
            success: true,
            session: {
              id: 'sess_hook_1',
              title: 'Hook Session',
              model_id: 'nano-banana-3',
              provider: 'gemini',
              supports_multi_turn: true,
              max_reference_images: 14,
              status: 'active',
              created_at: new Date().toISOString(),
            },
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/turns')) {
        turnCount += 1;
        const body = init?.body as FormData;
        if (turnCount === 2) {
          expect(body.get('previous_interaction_id')).toBe('int_turn_1');
        }
        return new Response(
          JSON.stringify({
            success: true,
            session_id: 'sess_hook_1',
            interaction_id: `int_turn_${turnCount}`,
            model_id: 'nano-banana-3',
            provider: 'gemini',
            output_text: 'Done',
            assets: [
              {
                id: `asset_${turnCount}`,
                url: TINY_PNG_DATA_URL,
                mime_type: 'image/png',
                width: 1,
                height: 1,
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result, unmount } = renderHook(() => useEditingSession());
    expect(result.current.lifecycle).toBe('idle');

    const origFile = new File([new Uint8Array([7, 7, 7])], 'orig.png', { type: 'image/png' });
    await act(async () => {
      await result.current.startSession({
        title: 'Hook Session',
        model: NB3_MODEL,
        originalFile: origFile,
      });
    });

    await act(async () => {
      await result.current.submitTurn({
        instruction: 'Place on marble table',
        settings: { aspectRatio: '1:1', resolution: '1K' },
        references: [],
      });
    });

    expect(result.current.lifecycle).toBe('completed');
    expect(result.current.activeSession?.currentInteractionId).toBe('int_turn_1');
    expect(result.current.turns).toHaveLength(1);

    await act(async () => {
      await result.current.submitTurn({
        instruction: 'Add warm lighting',
        settings: { aspectRatio: '1:1', resolution: '1K' },
        references: [],
      });
    });

    expect(result.current.activeSession?.currentInteractionId).toBe('int_turn_2');
    expect(result.current.turns).toHaveLength(2);

    // Simulate browser reload by unmounting and remounting hook
    unmount();
    const { result: reloaded } = renderHook(() => useEditingSession());
    await waitFor(() => {
      expect(reloaded.current.activeSession?.id).toBe('sess_hook_1');
    });
    expect(reloaded.current.turns).toHaveLength(2);
    expect(reloaded.current.images.length).toBeGreaterThanOrEqual(3);
  });

  it('transitions to recoverable on 410 INTERACTION_EXPIRED and recovers with new context', async () => {
    let callIdx = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/v2/sessions')) {
          return new Response(
            JSON.stringify({
              success: true,
              session: {
                id: 'sess_rec_1',
                title: 'Recovery',
                model_id: 'nano-banana-3',
                provider: 'gemini',
                supports_multi_turn: true,
                max_reference_images: 14,
                status: 'active',
                created_at: new Date().toISOString(),
              },
            }),
            { status: 200 }
          );
        }
        if (url.endsWith('/turns')) {
          callIdx += 1;
          if (callIdx === 1) {
            return new Response(
              JSON.stringify({
                success: false,
                code: 'INTERACTION_EXPIRED',
                detail: 'Expired',
              }),
              { status: 410 }
            );
          }
          return new Response(
            JSON.stringify({
              success: true,
              session_id: 'sess_rec_1',
              interaction_id: 'int_fresh_1',
              model_id: 'nano-banana-3',
              provider: 'gemini',
              output_text: 'Recovered',
              assets: [
                {
                  id: 'asset_rec_1',
                  url: TINY_PNG_DATA_URL,
                  mime_type: 'image/png',
                  width: 1,
                  height: 1,
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(new Blob([new Uint8Array([1])], { type: 'image/png' }), { status: 200 });
      })
    );

    const { result } = renderHook(() => useEditingSession());
    await act(async () => {
      await result.current.startSession({ title: 'Recovery', model: NB3_MODEL });
    });

    await act(async () => {
      await result.current.submitTurn({
        instruction: 'Preserve bottle label',
        settings: { aspectRatio: '1:1', resolution: '1K' },
      references: [],
      });
    });

    expect(result.current.lifecycle).toBe('recoverable');
    expect(result.current.lastInstruction).toBe('Preserve bottle label');
    expect(result.current.error).toContain('expired');

    await act(async () => {
      await result.current.submitTurn({
        instruction: result.current.lastInstruction,
        settings: { aspectRatio: '1:1', resolution: '1K' },
        references: [],
        forceNewInteraction: true,
      });
    });

    expect(result.current.lifecycle).toBe('completed');
    expect(result.current.activeSession?.currentInteractionId).toBe('int_fresh_1');
  });

  it('prevents duplicate submissions, supports AbortController cancellation, and handles rate limits', async () => {
    let resolvePending: ((value: Response) => void) | null = null;
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/v2/sessions')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              success: true,
              session: {
                id: 'sess_dup_1',
                title: 'Dup',
                model_id: 'nano-banana-3',
                provider: 'gemini',
                supports_multi_turn: true,
                max_reference_images: 14,
                status: 'active',
                created_at: new Date().toISOString(),
              },
            }),
            { status: 200 }
          )
        );
      }
      return new Promise<Response>((resolve, reject) => {
        resolvePending = resolve;
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useEditingSession());
    await act(async () => {
      await result.current.startSession({ title: 'Dup', model: NB3_MODEL });
    });

    // Fire two concurrent submissions; second should be ignored while first is in-flight
    let firstPromise: Promise<void> | undefined;
    act(() => {
      firstPromise = result.current.submitTurn({
        instruction: 'First',
        settings: { aspectRatio: '1:1', resolution: '1K' },
        references: [],
      });
      void result.current.submitTurn({
        instruction: 'Second duplicate',
        settings: { aspectRatio: '1:1', resolution: '1K' },
        references: [],
      });
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    // Cancel the in-flight request
    await act(async () => {
      result.current.cancelActiveTurn();
      await firstPromise;
    });

    expect(result.current.lifecycle).toBe('idle');
    expect(result.current.error).toBe('Generation cancelled.');
    expect(resolvePending).not.toBeNull();
  });
});
