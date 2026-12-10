import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../app/lib/dexie';
import {
  SessionApiError,
  createLocalSession,
  deleteLocalSession,
  executeSessionTurn,
  getLocalSessionBundle,
  listLocalSessions,
} from '../app/services/sessionService';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('sessionService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates, retrieves, lists, and deletes a local editing session with original Blob', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            session: {
              id: 'sess_test_1',
              title: 'Ceramic Mug Shoot',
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
      )
    );

    const originalFile = new File([new Uint8Array([1, 2, 3, 4])], 'mug.png', {
      type: 'image/png',
    });

    const created = await createLocalSession({
      title: 'Ceramic Mug Shoot',
      modelId: 'nano-banana-3',
      providerId: 'gemini',
      originalFile,
    });

    expect(created.id).toBe('sess_test_1');
    expect(created.originalImageId).toBeTruthy();

    const list = await listLocalSessions();
    expect(list).toHaveLength(1);
    expect(list[0]?.title).toBe('Ceramic Mug Shoot');

    const bundle = await getLocalSessionBundle('sess_test_1');
    expect(bundle.session?.id).toBe('sess_test_1');
    expect(bundle.images).toHaveLength(1);
    expect(bundle.images[0]?.blob).toBeInstanceOf(Blob);

    await deleteLocalSession('sess_test_1');
    expect(await listLocalSessions()).toHaveLength(0);
    expect(await db.sessionImages.count()).toBe(0);
  });

  it('persists turns, generated Blobs, interaction IDs, and handles missing sessions', async () => {
    const mockFetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v2/sessions')) {
        return new Response(
          JSON.stringify({
            success: true,
            session: {
              id: 'sess_turn_1',
              title: 'Watch Edit',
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
        return new Response(
          JSON.stringify({
            success: true,
            session_id: 'sess_turn_1',
            interaction_id: 'int_abc_1',
            model_id: 'nano-banana-3',
            provider: 'gemini',
            output_text: 'Updated lighting.',
            assets: [
              {
                id: 'asset_1',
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
      // dataUrlToBlob fetch
      return new Response(new Blob([new Uint8Array([9, 8, 7])], { type: 'image/png' }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', mockFetch);

    const session = await createLocalSession({
      title: 'Watch Edit',
      modelId: 'nano-banana-3',
      providerId: 'gemini',
    });

    const result = await executeSessionTurn({
      session,
      instruction: 'Add soft studio reflection',
      settings: { aspectRatio: '1:1', resolution: '1K', outputMimeType: 'image/png' },
    });

    expect(result.turn.sequenceNumber).toBe(1);
    expect(result.turn.providerInteractionId).toBe('int_abc_1');
    expect(result.updatedSession.currentInteractionId).toBe('int_abc_1');
    expect(result.updatedSession.activeImageId).toBe(result.generatedImage.id);
    expect(result.generatedImage.blob).toBeInstanceOf(Blob);

    const missing = await getLocalSessionBundle('does_not_exist');
    expect(missing.session).toBeUndefined();
    expect(missing.turns).toEqual([]);
  });

  it('marks session expired on 410 INTERACTION_EXPIRED and persists failed turn', async () => {
    const mockFetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v2/sessions')) {
        return new Response(
          JSON.stringify({
            success: true,
            session: {
              id: 'sess_exp_1',
              title: 'Expire Test',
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
      return new Response(
        JSON.stringify({
          success: false,
          code: 'INTERACTION_EXPIRED',
          detail: 'Interaction expired',
        }),
        { status: 410 }
      );
    });
    vi.stubGlobal('fetch', mockFetch);

    const session = await createLocalSession({
      title: 'Expire Test',
      modelId: 'nano-banana-3',
      providerId: 'gemini',
    });

    await expect(
      executeSessionTurn({
        session,
        instruction: 'Change background',
        settings: { aspectRatio: '1:1', resolution: '1K' },
        previousInteractionId: 'int_old',
      })
    ).rejects.toThrow(SessionApiError);

    const bundle = await getLocalSessionBundle('sess_exp_1');
    expect(bundle.session?.status).toBe('expired');
    expect(bundle.session?.currentInteractionId).toBeNull();
    expect(bundle.turns).toHaveLength(1);
    expect(bundle.turns[0]?.errorCode).toBe('INTERACTION_EXPIRED');
  });
});
