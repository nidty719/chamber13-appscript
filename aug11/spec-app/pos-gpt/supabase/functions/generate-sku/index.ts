import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

serve(async () => {
  const generateSKU = (length = 12) => {
    let sku = '';
    const pool = '0123456789';
    for (let i = 0; i < length; i++) {
      sku += pool.charAt(Math.floor(Math.random() * pool.length));
    }
    return sku;
  };

  const generateItemId = () => {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 7);
    const counter = Math.floor(Math.random() * 1000);
    return `${timestamp}${randomString}${counter.toString().padStart(3, '0')}`;
  };

  const generateTransactionId = () => {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 7);
    return `${timestamp}${randomString}`;
  };

  return new Response(
    JSON.stringify({ sku: generateSKU(), itemId: generateItemId(), transactionId: generateTransactionId() }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
