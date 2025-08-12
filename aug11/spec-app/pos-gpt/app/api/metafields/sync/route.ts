import { NextResponse } from 'next/server';

export async function POST() {
  // Stub: call Edge Function to sync metafields
  return NextResponse.json({ success: true });
}
