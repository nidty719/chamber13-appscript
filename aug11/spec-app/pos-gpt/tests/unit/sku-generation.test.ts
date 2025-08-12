import { describe, it, expect } from '@jest/globals';

function generateSKU(length = 12) {
  let sku = '';
  const pool = '0123456789';
  for (let i = 0; i < length; i++) sku += pool.charAt(Math.floor(Math.random() * pool.length));
  return sku;
}

describe('SKU Generation', () => {
  it('should generate unique 12-digit SKU', () => {
    const sku1 = generateSKU();
    const sku2 = generateSKU();
    expect(sku1).toHaveLength(12);
    expect(sku1).not.toBe(sku2);
    expect(sku1).toMatch(/^\d{12}$/);
  });
});
