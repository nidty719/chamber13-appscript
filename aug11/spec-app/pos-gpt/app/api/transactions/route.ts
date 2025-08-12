import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');

export async function POST(req: NextRequest) {
  const { items, customerId, paymentMethod } = await req.json();
  if (!customerId || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const transactionId = `${Date.now()}${Math.random().toString(36).slice(2, 7)}`;

  const inventoryRows = items.map((item: any) => ({
    transaction_id: transactionId,
    item_id: randomUUID(),
    sku: String(Math.floor(Math.random() * 1e12)).padStart(12, '0'),
    customer_id: customerId,
    title: item.title,
    size_label: item.size_label,
    packaging: item.packaging,
    condition: item.condition,
    cost: item.cost,
    list_price: item.list_price,
    payment_method: paymentMethod || 'Cash',
    is_shoes: !!item.is_shoes,
    upload_status: 'pending'
  }));

  const { error } = await supabase.from('inventory').insert(inventoryRows);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true, transactionId });
}
