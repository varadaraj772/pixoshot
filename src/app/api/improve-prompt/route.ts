import { NextResponse } from 'next/server';
import {
  HttpError,
  byokKeyFromRequest,
  errorResponse,
  formString,
  readFormData,
  resolveApiKey,
  serverApiKey,
} from '@/server/http';
import { clientIp, enforceRateLimit } from '@/server/rateLimit';

// gemini-2.5-flash was shut down on 2026-12-01; gemini-3.8-flash is the current stable Flash model.
const DEFAULT_PROMPT_MODEL = 'gemini-3.8-flash';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await enforceRateLimit(`improve_prompt:${clientIp(request)}`, 60, 3600);
    const form = await readFormData(request);
    const prompt = formString(form, 'prompt');
    if (!prompt) throw new HttpError(422, 'prompt is required');
    if (prompt.length > 2000) throw new HttpError(422, 'prompt must be 2000 characters or fewer');

    // Prompt polishing is an optional Gemini helper. Fail with a clear, actionable message
    // instead of a generic 401 when the user only configured another provider.
    if (!byokKeyFromRequest(request, 'gemini') && !serverApiKey('gemini')) {
      throw new HttpError(
        400,
        'Prompt polishing needs a Gemini API key. Add one in Settings, or edit the prompt yourself; image generation still works with your other provider keys.'
      );
    }
    const apiKey = resolveApiKey(request, 'gemini');

    const instruction = `
You are a professional product photography expert. Please improve and enhance the following product photography prompt to make it more detailed, professional, and effective for AI image generation.

Original prompt: "${prompt}"

Please provide an improved version that includes:
1. More specific lighting details
2. Better composition descriptions
3. Professional photography terminology
4. Enhanced visual details
5. Better color and mood descriptions
6. Technical photography aspects

Return only the improved prompt, nothing else.`;

    const model = process.env.PROMPT_IMPROVE_MODEL || DEFAULT_PROMPT_MODEL;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: instruction }] }] }),
        signal: AbortSignal.timeout(60_000),
      }
    );
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 280);
      throw new HttpError(
        response.status === 401 || response.status === 403 || response.status === 429 ? response.status : 500,
        `Failed to improve prompt: ${detail}`
      );
    }
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    if (!text) throw new HttpError(500, 'Failed to generate improved prompt');

    return NextResponse.json({ success: true, original_prompt: prompt, improved_prompt: text });
  } catch (error) {
    return errorResponse(error);
  }
}
