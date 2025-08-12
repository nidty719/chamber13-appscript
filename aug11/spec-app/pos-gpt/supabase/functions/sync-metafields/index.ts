import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async () => {
  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  const store = Deno.env.get('SHOPIFY_STORE');
  const token = Deno.env.get('SHOPIFY_ACCESS_TOKEN');

  if (!store || !token) return new Response(JSON.stringify({ error: 'Shopify env not set' }), { status: 400 });

  const mfResp = await fetch(`https://${store}.myshopify.com/admin/api/2024-01/metafields.json`, {
    headers: { 'X-Shopify-Access-Token': token }
  });
  const { metafields } = await mfResp.json();

  const sizeMetafields = (metafields || []).filter((m: any) => m.namespace === 'custom.size');
  for (const field of sizeMetafields) {
    await supabase.from('metafields').upsert(
      {
        field_name: field.key,
        shopify_id: String(field.id),
        field_type: field.type,
        category: 'size'
      },
      { onConflict: 'shopify_id' }
    );
  }

  return new Response(JSON.stringify({ metafields_synced: sizeMetafields.length }), { headers: { 'Content-Type': 'application/json' } });
});
