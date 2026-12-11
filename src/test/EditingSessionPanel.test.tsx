import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import EditingSessionPanel from '../app/components/editor/EditingSessionPanel';
import type { ModelDefinition } from '../types/providers';

const NB3_MODEL: ModelDefinition = {
  id: 'nano-banana-3',
  provider: 'gemini',
  api_model_id: 'gemini-nano-banana-3',
  name: 'Nano Banana 3',
  description: 'Flagship Gemini 3 image model',
  capabilities: ['image_generation', 'image_editing', 'transparency'],
  supported_resolutions: ['1K', '2K', '4K'],
  supported_aspect_ratios: ['1:1'],
  max_reference_images: 14,
  supports_transparency: true,
  supports_image_editing: true,
  supports_multi_turn: true,
  status: 'available',
};

const OPENAI_MODEL: ModelDefinition = {
  id: 'gpt-image-2',
  provider: 'openai',
  api_model_id: 'gpt-image-2',
  name: 'GPT Image 2',
  description: 'OpenAI 1K',
  capabilities: ['image_generation'],
  supported_resolutions: ['1K'],
  supported_aspect_ratios: ['1:1'],
  max_reference_images: 1,
  supports_transparency: false,
  supports_image_editing: true,
  supports_multi_turn: false,
  status: 'available',
};

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('EditingSessionPanel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows unsupported capability warning for single-turn models', () => {
    render(
      <EditingSessionPanel
        activeModel={OPENAI_MODEL}
        settings={{ aspectRatio: '1:1', resolution: '1K' }}
      />
    );
    expect(screen.getByText(/only supports single-turn generation/i)).toBeInTheDocument();
  });

  it('creates a session, runs turns, displays history, and handles recoverable expired interactions', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock/img'),
      revokeObjectURL: vi.fn(),
    });

    let turnCall = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/v2/sessions')) {
          return new Response(
            JSON.stringify({
              success: true,
              session: {
                id: 'sess_ui_1',
                title: 'Session 1',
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
          turnCall += 1;
          if (turnCall === 2) {
            return new Response(
              JSON.stringify({
                success: false,
                code: 'INTERACTION_EXPIRED',
                detail: 'Provider interaction expired',
              }),
              { status: 410 }
            );
          }
          return new Response(
            JSON.stringify({
              success: true,
              session_id: 'sess_ui_1',
              interaction_id: `int_ui_${turnCall}`,
              model_id: 'nano-banana-3',
              provider: 'gemini',
              output_text: 'Generated',
              assets: [
                {
                  id: `asset_ui_${turnCall}`,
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
        return new Response(new Blob([new Uint8Array([1, 2])], { type: 'image/png' }), {
          status: 200,
        });
      })
    );

    const initialFile = new File([new Uint8Array([5, 6])], 'shoe.png', { type: 'image/png' });
    render(
      <EditingSessionPanel
        activeModel={NB3_MODEL}
        settings={{ aspectRatio: '1:1', resolution: '1K' }}
        initialFile={initialFile}
      />
    );

    expect(screen.getByText(/Click/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /new session/i }));
    const input = await screen.findByPlaceholderText(/Describe the edit/i);

    // Turn 1 succeeds
    await user.type(input, 'Place shoe on concrete plinth');
    await user.click(screen.getByRole('button', { name: /send turn/i }));

    expect(await screen.findByText('Turn #1')).toBeInTheDocument();
    expect(screen.getByText('Place shoe on concrete plinth')).toBeInTheDocument();
    expect(await screen.findByText('Turn saved locally')).toBeInTheDocument();

    // Turn 2 expires -> recoverable state
    await user.type(input, 'Add dramatic rim light');
    await user.click(screen.getByRole('button', { name: /send turn/i }));

    const recoverBtn = await screen.findByRole('button', { name: /continue with new context/i });
    expect(recoverBtn).toBeInTheDocument();

    // Click recover -> Turn 3 succeeds
    await user.click(recoverBtn);
    await waitFor(() => {
      expect(screen.getByText('Turn #3')).toBeInTheDocument();
    });
  });
});
