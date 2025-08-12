import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req: Request) => {
  const { inventoryIds } = await req.json();

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const { data, error } = await supabase
    .from('inventory')
    .select('*')
    .in('id', inventoryIds);

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  // Stub: return a placeholder PDF payload
  return new Response(new Uint8Array(), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="labels.pdf"'
    }
  });
});
