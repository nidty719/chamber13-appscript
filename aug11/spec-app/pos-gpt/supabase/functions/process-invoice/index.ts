import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function generateTransactionId() {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 7);
  return `${timestamp}${randomString}`;
}

serve(async (req: Request) => {
  const { items, customerId, paymentMethod } = await req.json();

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  try {
    const transactionId = generateTransactionId();

    const inventoryRows = (items as any[]).map((item) => ({
      transaction_id: transactionId,
      item_id: crypto.randomUUID(),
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
    if (error) throw new Error(error.message);

    return new Response(JSON.stringify({ success: true, transactionId }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 500 });
  }
});
