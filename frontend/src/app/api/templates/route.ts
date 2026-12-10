import { NextResponse } from 'next/server';
import { TEMPLATES } from '@/server/templates';

export const runtime = 'nodejs';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(TEMPLATES);
}
