import { NextResponse } from 'next/server';

export async function POST() {
  // Stub: call Edge Function to sync QuickBooks
  return NextResponse.json({ success: true });
}
