-- Schema from specs/pos.md
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  id_number TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  transaction_count INTEGER DEFAULT 0,
  total_spent DECIMAL(10,2) DEFAULT 0,
  notes TEXT
);

CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  shopify_vendor_id TEXT,
  quickbooks_vendor_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE product_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  shopify_type_id TEXT,
  display_order INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE metafields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_name TEXT UNIQUE NOT NULL,
  shopify_id TEXT,
  field_type TEXT,
  category TEXT,
  display_order INTEGER,
  is_active BOOLEAN DEFAULT true
);

CREATE TABLE collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT UNIQUE NOT NULL,
  shopify_collection_id TEXT,
  is_active BOOLEAN DEFAULT true
);

CREATE TABLE inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id TEXT UNIQUE NOT NULL,
  item_id TEXT UNIQUE NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  brand_id UUID REFERENCES brands(id),
  product_type_id UUID REFERENCES product_types(id),
  title TEXT NOT NULL,
  item_description TEXT,
  description_notes TEXT,
  size_label TEXT,
  size_metafield_id UUID REFERENCES metafields(id),
  packaging TEXT,
  packaging_metafield_id UUID REFERENCES metafields(id),
  condition TEXT,
  condition_metafield_id UUID REFERENCES metafields(id),
  color_label TEXT,
  color_metafield_id UUID REFERENCES metafields(id),
  cost DECIMAL(10,2) NOT NULL,
  list_price DECIMAL(10,2) NOT NULL,
  payment_method TEXT,
  is_shoes BOOLEAN DEFAULT false,
  is_bulk_listing BOOLEAN DEFAULT false,
  is_alias BOOLEAN DEFAULT false,
  upload_status TEXT DEFAULT 'pending',
  shopify_product_id TEXT,
  quickbooks_bill_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  sold_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);

CREATE VIEW bulk_listings AS SELECT * FROM inventory WHERE is_bulk_listing = true;
CREATE VIEW aliased_items AS SELECT * FROM inventory WHERE is_alias = true;

CREATE TABLE print_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id UUID REFERENCES inventory(id),
  status TEXT DEFAULT 'pending',
  label_count INTEGER DEFAULT 1,
  printed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL,
  record_id UUID NOT NULL,
  action TEXT NOT NULL,
  old_values JSONB,
  new_values JSONB,
  user_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
