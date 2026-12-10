import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { DEFAULT_MODEL_ID, resolveModel } from '@/server/adapters';
import { HttpError, errorResponse } from '@/server/http';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    let body: { model?: string; title?: string | null } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      body = {};
    }

    let model;
    try {
      model = resolveModel(body.model || DEFAULT_MODEL_ID);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : 'Unsupported model');
    }
    if (!model.supports_multi_turn) {
      throw new HttpError(
        400,
        `Model '${model.id}' (${model.provider}) does not support multi-turn editing sessions. ` +
          "Select a multi-turn capable model such as 'nano-banana-3'."
      );
    }

    const title = (body.title || '').trim() || 'Untitled Editing Session';
    return NextResponse.json({
      success: true,
      session: {
        id: `sess_${randomBytes(8).toString('hex')}`,
        title,
        model_id: model.id,
        provider: model.provider,
        supports_multi_turn: model.supports_multi_turn,
        max_reference_images: model.max_reference_images,
        status: 'active',
        created_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
