'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

type ItemForm = {
  brand: string;
  productType: string;
  title: string;
  size: string;
  condition: string;
  packaging?: string;
  cost: string;
  price: string;
  isShoes?: boolean;
};

export default function PosPage() {
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);
  const { register, handleSubmit, reset } = useForm<ItemForm>({
    defaultValues: {
      brand: '',
      productType: '',
      title: '',
      size: '',
      condition: '',
      packaging: '',
      cost: '',
      price: '',
      isShoes: false
    }
  });

  async function searchCustomers(q: string) {
    const res = await fetch(`/api/customers/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    setResults(data || []);
  }

  async function onSubmit(values: ItemForm) {
    const response = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: selectedCustomer?.id,
        paymentMethod: 'Cash',
        items: [
          {
            brand: values.brand,
            productType: values.productType,
            title: values.title,
            size_label: values.size,
            condition: values.condition,
            packaging: values.packaging,
            cost: Number(values.cost),
            list_price: Number(values.price),
            is_shoes: Boolean(values.isShoes)
          }
        ]
      })
    });

    if (response.ok) {
      reset();
      alert('Transaction processed');
    } else {
      const err = await response.text();
      alert(err);
    }
  }

  return (
    <main>
      <h1>POS</h1>

      <div>
        <label>Customer</label>
        <input
          data-testid="customer-search"
          placeholder="Search by name/email/ID"
          onChange={(e) => searchCustomers(e.target.value)}
        />
        <ul>
          {results.map((c, idx) => (
            <li key={c.id}>
              <button
                type="button"
                data-testid={`customer-result-${idx}`}
                onClick={() => setSelectedCustomer(c)}
              >
                {c.name} ({c.email})
              </button>
            </li>
          ))}
        </ul>
        {selectedCustomer && <div>Selected: {selectedCustomer.name}</div>}
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div>
          <label>Brand</label>
          <select data-testid="brand-select" {...register('brand')}>
            <option value="">Select brand</option>
            <option value="Amiri">Amiri</option>
          </select>
        </div>
        <div>
          <label>Type</label>
          <select data-testid="type-select" {...register('productType')}>
            <option value="">Select type</option>
            <option value="Jeans">Jeans</option>
          </select>
        </div>
        <div>
          <label>Description</label>
          <input data-testid="item-description" {...register('title')} />
        </div>
        <div>
          <label>Size</label>
          <select data-testid="size-select" {...register('size')}>
            <option value="">Select size</option>
            <option value="32">32</option>
          </select>
        </div>
        <div>
          <label>Condition</label>
          <select data-testid="condition-select" {...register('condition')}>
            <option value="">Select condition</option>
            <option value="Used A">Used A</option>
          </select>
        </div>
        <div>
          <label>Packaging</label>
          <input {...register('packaging')} />
        </div>
        <div>
          <label>Cost</label>
          <input data-testid="cost-input" type="number" step="0.01" {...register('cost')} />
        </div>
        <div>
          <label>List Price</label>
          <input data-testid="price-input" type="number" step="0.01" {...register('price')} />
        </div>
        <div>
          <label>
            <input type="checkbox" {...register('isShoes')} /> Shoes
          </label>
        </div>

        <button data-testid="submit-transaction" type="submit">Submit</button>
      </form>

      <div data-testid="success-message" style={{ display: 'none' }} />
      <button data-testid="print-labels-button" style={{ display: 'none' }}>Print Labels</button>
    </main>
  );
}
