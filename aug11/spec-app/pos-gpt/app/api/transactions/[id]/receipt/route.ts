import { NextRequest, NextResponse } from 'next/server';

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  // Stub: generate receipt PDF link or data
  return new NextResponse(`Receipt for transaction ${params.id}`, {
    headers: { 'Content-Type': 'text/plain' }
  });
}
