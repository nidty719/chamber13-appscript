import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { inventoryIds } = await req.json();
  if (!Array.isArray(inventoryIds) || inventoryIds.length === 0) {
    return NextResponse.json({ error: 'No inventoryIds' }, { status: 400 });
  }
  // In production, call Supabase Edge Function
  return NextResponse.json({ success: true, inventoryIds });
}
