import { NextRequest, NextResponse } from 'next/server';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  // Stub: return status for a sync job
  return NextResponse.json({ id: params.id, status: 'pending' });
}
