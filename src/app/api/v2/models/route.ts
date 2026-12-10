import { NextResponse } from 'next/server';
import { DEFAULT_MODEL_ID, listPublicModels } from '@/server/adapters';

export const runtime = 'nodejs';

export async function GET(request: Request): Promise<NextResponse> {
  const raw = new URL(request.url).searchParams.get('include_deprecated');
  const includeDeprecated = raw === null ? true : !['0', 'false', 'no'].includes(raw.toLowerCase());
  return NextResponse.json({
    success: true,
    default_model: DEFAULT_MODEL_ID,
    models: listPublicModels(includeDeprecated),
  });
}
