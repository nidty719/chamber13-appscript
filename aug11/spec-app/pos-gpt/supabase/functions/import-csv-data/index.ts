import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Papa from 'https://esm.sh/papaparse@5.4.1';

serve(async (req: Request) => {
  const { csvContent } = await req.json();

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const parsed = Papa.parse(csvContent, { header: true });

  const customersMap = new Map<string, any>();
  for (const row of parsed.data as any[]) {
    if (row.Email && !customersMap.has(row.Email)) {
      customersMap.set(row.Email, {
        name: row.Name,
        email: row.Email,
        phone: row.Phone,
        id_number: row.Phone
      });
    }
  }

  const customers = Array.from(customersMap.values());
  const { data: insertedCustomers, error: customersError } = await supabase
    .from('customers')
    .upsert(customers, { onConflict: 'email' })
    .select();

  if (customersError) {
    return new Response(JSON.stringify({ error: customersError.message }), { status: 500 });
  }

  const customerIdMap = new Map(insertedCustomers!.map((c: any) => [c.email, c.id]));

  const inventoryItems = (parsed.data as any[]).map((row: any) => ({
    customer_id: customerIdMap.get(row.Email) ?? null,
    title: row.Title,
    size_label: row.Size,
    packaging: row.Packaging,
    condition: row.Condition,
    cost: parseFloat(row.Cost) || 0,
    list_price: parseFloat(row['List price']) || 0,
    payment_method: row['Payment Method'],
    sku: String(Math.floor(Math.random() * 1e12)).padStart(12, '0'),
    transaction_id: row['Transaction ID'] || `${Date.now()}${Math.random().toString(36).slice(2, 7)}`,
    item_id: row['Item ID'] || crypto.randomUUID(),
    upload_status: row.uploaded === 'yes' ? 'uploaded' : 'pending',
    is_shoes: row.Shoes === 'TRUE',
    created_at: row.timestamp ? new Date(row.timestamp).toISOString() : new Date().toISOString()
  }));

  const { error: inventoryError } = await supabase.from('inventory').insert(inventoryItems);
  if (inventoryError) {
    return new Response(JSON.stringify({ error: inventoryError.message }), { status: 500 });
  }

  return new Response(
    JSON.stringify({ customersImported: customers.length, inventoryImported: inventoryItems.length }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
