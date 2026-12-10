import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> }
): Promise<NextResponse> {
  const { sessionId } = await context.params;
  return NextResponse.json({
    success: true,
    session_id: sessionId,
    storage: 'local-first',
    message: 'Editing sessions and turn history are persisted locally in the browser (IndexedDB).',
  });
}
