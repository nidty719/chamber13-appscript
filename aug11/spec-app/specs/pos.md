# Chamber 13 POS System Migration Specification
## Google Sheets/AppScript → Next.js + Supabase

---

## High Level Objective

### Current System Overview
Chamber 13 currently operates a high-end streetwear resale shop in NYC using:
- **Frontend**: Google Sheets with custom forms and data entry
- **Backend Logic**: Google AppScript for automation and processing
- **Workflow Automation**: n8n for integrations
- **External Services**: 
  - Shopify (product listings)
  - QuickBooks (accounting)
  - Railway-hosted Flask API (label printing)

### Migration Goals
Transform the existing system into a modern, scalable web application using:
- **Starter Template**: [next-supabase-starter](https://github.com/maximilian-V/next-supabase-starter) as foundation
- **Frontend**: Next.js (from starter template) with TypeScript
- **Backend**: Supabase (PostgreSQL + Edge Functions)
- **Authentication**: Supabase Auth (pre-configured in starter)
- **Real-time**: Supabase Realtime for live updates
- **File Storage**: Supabase Storage for receipts/documents

### Key Business Requirements (from `ai-docs/meeting_transcript.json`)
1. **Streamlined POS Interface**: Clean, intuitive interface optimized for rapid data entry by employees
2. **Field Reorganization** (lines 18-46): Brand first (syncs to vendor), Item Type second, free-form description
3. **Customer Management** (lines 173-196): Dropdown selection with ID numbers instead of phone
4. **Condition Updates** (lines 61-78): New grading system (New with/without tags, Used A+ through F)
5. **Packaging & Variants** (lines 30-61): Both as metafield AND variant (like Size currently works)
6. **Automated Integrations**: Seamless sync with Shopify and QuickBooks
7. **Label Printing**: Generate barcode labels (2 for shoes per `ai-docs/Code.gs:496-499`)
8. **Alias/Archive System** (lines 58-65): Items marked as alias go to separate sheet, not Shopify

### Initial Setup Steps
1. **Clone Starter Template**:
   ```bash
   git clone https://github.com/maximilian-V/next-supabase-starter.git chamber13-pos
   cd chamber13-pos
   npm install
   ```

2. **Configure Supabase Project**:
   - Create new Supabase project
   - Update `.env.local` with Supabase credentials
   - Run database migrations

3. **Import Historical Data**:
   - Process `ai-docs/Inventory - Inventory.csv` 
   - Extract and deduplicate customer records
   - Populate initial database tables

---

## Data Import Strategy

### CSV Data Processing
The existing `ai-docs/Inventory - Inventory.csv` contains historical transaction data (50+ rows sampled) that needs to be:
1. **Parsed and cleaned**: Handle inconsistent formats, missing values
2. **Customer extraction**: Create unique customer records from Name/Email/Phone columns
   - Examples: "Zac Lobel" (zaclobel123@gmail.com), "Ramy Ahmed" (restockednyc@gmail.com)
3. **Data transformation**: Convert to new database schema
   - Map existing columns to new structure
   - Handle "uploaded" status (yes/no) to upload_status enum
   - Convert TRUE/FALSE strings to booleans for Shoes field
4. **Relationship mapping**: Link inventory items to customers, brands, etc.

### Import Implementation
```typescript
// supabase/functions/import-csv-data/index.ts
import { createClient } from '@supabase/supabase-js';
import Papa from 'papaparse';

export async function importHistoricalData(csvContent: string) {
  const parsed = Papa.parse(csvContent, { header: true });
  
  // 1. Extract unique customers
  const customersMap = new Map();
  for (const row of parsed.data) {
    if (row.Email && !customersMap.has(row.Email)) {
      customersMap.set(row.Email, {
        name: row.Name,
        email: row.Email,
        phone: row.Phone,
        id_number: row.Phone, // Using phone as ID for historical data
      });
    }
  }
  
  // 2. Insert customers
  const customers = Array.from(customersMap.values());
  const { data: insertedCustomers } = await supabase
    .from('customers')
    .upsert(customers, { onConflict: 'email' })
    .select();
  
  // 3. Create email->id mapping
  const customerIdMap = new Map(
    insertedCustomers.map(c => [c.email, c.id])
  );
  
  // 4. Process inventory items
  const inventoryItems = parsed.data.map(row => ({
    customer_id: customerIdMap.get(row.Email),
    title: row.Title,
    size_label: row.Size,
    packaging: row.Packaging,
    condition: row.Condition,
    cost: parseFloat(row.Cost) || 0,
    list_price: parseFloat(row['List price']) || 0,
    payment_method: row['Payment Method'],
    sku: row.SKU,
    transaction_id: row['Transaction ID'],
    item_id: row['Item ID'],
    upload_status: row.uploaded === 'yes' ? 'uploaded' : 'pending',
    is_shoes: row.Shoes === 'TRUE',
    created_at: new Date(row.timestamp),
    // Map other fields as needed
  }));
  
  // 5. Bulk insert inventory
  await supabase
    .from('inventory')
    .insert(inventoryItems);
  
  return {
    customersImported: customers.length,
    inventoryImported: inventoryItems.length
  };
}
```

---

## Type Changes

### Database Schema (Supabase PostgreSQL)

```sql
-- Customer Management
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

-- Brands/Vendors
CREATE TABLE brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  shopify_vendor_id TEXT,
  quickbooks_vendor_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Product Types
CREATE TABLE product_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  shopify_type_id TEXT,
  display_order INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Metafields Configuration
CREATE TABLE metafields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_name TEXT UNIQUE NOT NULL,
  shopify_id TEXT,
  field_type TEXT,
  category TEXT, -- 'size', 'color', 'packaging', 'condition', etc.
  display_order INTEGER,
  is_active BOOLEAN DEFAULT true
);

-- Collections
CREATE TABLE collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT UNIQUE NOT NULL,
  shopify_collection_id TEXT,
  is_active BOOLEAN DEFAULT true
);

-- Main Inventory Table
CREATE TABLE inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Transaction Info
  transaction_id TEXT UNIQUE NOT NULL,
  item_id TEXT UNIQUE NOT NULL,
  sku TEXT UNIQUE NOT NULL,
  
  -- Customer Reference
  customer_id UUID REFERENCES customers(id),
  
  -- Product Details
  brand_id UUID REFERENCES brands(id),
  product_type_id UUID REFERENCES product_types(id),
  title TEXT NOT NULL,
  item_description TEXT, -- "MX1 black patch"
  description_notes TEXT, -- damage notes
  
  -- Variants & Attributes
  size_label TEXT,
  size_metafield_id UUID REFERENCES metafields(id),
  packaging TEXT,
  packaging_metafield_id UUID REFERENCES metafields(id),
  condition TEXT,
  condition_metafield_id UUID REFERENCES metafields(id),
  color_label TEXT,
  color_metafield_id UUID REFERENCES metafields(id),
  
  -- Pricing
  cost DECIMAL(10,2) NOT NULL,
  list_price DECIMAL(10,2) NOT NULL,
  payment_method TEXT,
  
  -- Flags
  is_shoes BOOLEAN DEFAULT false,
  is_bulk_listing BOOLEAN DEFAULT false,
  is_alias BOOLEAN DEFAULT false,
  
  -- Status
  upload_status TEXT DEFAULT 'pending', -- 'pending', 'uploaded', 'failed', 'archived'
  shopify_product_id TEXT,
  quickbooks_bill_id TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  sold_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ
);

-- Bulk Listings (subset of inventory marked for bulk)
CREATE VIEW bulk_listings AS
  SELECT * FROM inventory WHERE is_bulk_listing = true;

-- Aliased Items (items not for Shopify)
CREATE VIEW aliased_items AS
  SELECT * FROM inventory WHERE is_alias = true;

-- Print Queue
CREATE TABLE print_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id UUID REFERENCES inventory(id),
  status TEXT DEFAULT 'pending', -- 'pending', 'printing', 'completed', 'failed'
  label_count INTEGER DEFAULT 1,
  printed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audit Log
CREATE TABLE audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name TEXT NOT NULL,
  record_id UUID NOT NULL,
  action TEXT NOT NULL, -- 'create', 'update', 'delete'
  old_values JSONB,
  new_values JSONB,
  user_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### TypeScript Type Definitions

```typescript
// Customer Types
interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  idNumber?: string;
  createdAt: Date;
  updatedAt: Date;
  transactionCount: number;
  totalSpent: number;
  notes?: string;
}

// Product Types
interface Brand {
  id: string;
  name: string;
  shopifyVendorId?: string;
  quickbooksVendorId?: string;
}

interface ProductType {
  id: string;
  name: string;
  shopifyTypeId?: string;
  displayOrder: number;
}

// Inventory Types
interface InventoryItem {
  id: string;
  transactionId: string;
  itemId: string;
  sku: string;
  
  // Relations
  customer: Customer;
  brand: Brand;
  productType: ProductType;
  
  // Product Details
  title: string;
  itemDescription?: string;
  descriptionNotes?: string;
  
  // Attributes
  sizeLabel: string;
  packaging: string;
  condition: ConditionGrade;
  colorLabel?: string;
  
  // Pricing
  cost: number;
  listPrice: number;
  paymentMethod: PaymentMethod;
  
  // Flags
  isShoes: boolean;
  isBulkListing: boolean;
  isAlias: boolean;
  
  // Status
  uploadStatus: UploadStatus;
  shopifyProductId?: string;
  quickbooksBillId?: string;
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  soldAt?: Date;
  archivedAt?: Date;
}

// Enums
enum ConditionGrade {
  NEW_WITH_TAGS = 'New with tags',
  NEW_WITHOUT_TAGS = 'New without tags',
  USED_A_PLUS = 'Used A+',
  USED_A = 'Used A',
  USED_B_PLUS = 'Used B+',
  USED_B = 'Used B',
  USED_C_PLUS = 'Used C+',
  USED_C = 'Used C',
  USED_D = 'Used D',
  USED_F = 'Used F'
}

enum PaymentMethod {
  CASH = 'Cash',
  CARD = 'Card',
  VENMO = 'Venmo',
  ZELLE = 'Zelle',
  PAYPAL = 'PayPal',
  OTHER = 'Other'
}

enum UploadStatus {
  PENDING = 'pending',
  UPLOADED = 'uploaded',
  FAILED = 'failed',
  ARCHIVED = 'archived'
}

// Label Printing Types
interface LabelData {
  name: string;
  size: string;
  price: string;
  barcode: string;
  condition: string;
  packaging?: string;
  color?: string;
  fabric?: string;
  ageGroup?: string;
  neckline?: string;
  targetGender?: string;
  collection?: string;
}
```

---

## Method Changes

### Supabase Edge Functions Architecture

All Edge Functions will be deployed to `/supabase/functions/` directory following the starter template structure.

#### Edge Functions List and Responsibilities

1. **process-invoice** - Main transaction processing (replaces AppScript `processInvoice3()` from `ai-docs/Code.gs:213-417`)
2. **print-labels** - PDF generation for barcode labels (replaces Flask API from `ai-docs/api-printer.py`)
3. **customer-lookup** - Customer search and autocomplete
4. **import-csv-data** - Historical data import from `ai-docs/Inventory - Inventory.csv`
5. **sync-shopify** - Shopify product creation/update (replaces n8n nodes from `ai-docs/Kopel Thirftshop inventory - v5.3live.json`)
6. **sync-quickbooks** - QuickBooks bill creation (replaces n8n QuickBooks nodes)
7. **sync-metafields** - Sync Shopify metafields to keep fields in sync
8. **metafield-resolver** - Convert friendly names to IDs (replaces `getMetafieldLookups()` from `ai-docs/Code.gs:75-119`)
9. **generate-sku** - SKU and ID generation (replaces functions from `ai-docs/Code.gs:127-156`)
10. **bulk-upload** - Bulk inventory processing
11. **archive-items** - Handle alias/archive operations

### From AppScript to Supabase Edge Functions

#### 1. Invoice Processing
**Current (AppScript from `ai-docs/Code.gs:213-417`):**
```javascript
function processInvoice3() {
  // Duplicate prevention using Script Properties
  // Get customer data from POS sheet (B1-B4, P22)
  // Loop through items (rows 7-30)
  // Convert friendly names to metafield IDs using getMetafieldLookups()
  // Send to printer webhook at https://printerapi-production.up.railway.app/create_labels
  // Update inventory sheet
}
```

**New (Supabase Edge Function):**
```typescript
// supabase/functions/process-invoice/index.ts
export const processInvoice = async (req: Request) => {
  const { items, customerId, paymentMethod } = await req.json();
  
  // Begin transaction
  const { data: transaction } = await supabase.rpc('begin_transaction');
  
  try {
    // 1. Validate customer
    const customer = await validateCustomer(customerId);
    
    // 2. Generate transaction ID
    const transactionId = generateTransactionId();
    
    // 3. Process each item
    const inventoryItems = [];
    for (const item of items) {
      // Generate SKU
      const sku = generateSKU();
      const itemId = generateItemId();
      
      // Convert friendly names to metafield IDs
      const metafields = await resolveMetafields(item);
      
      // Create inventory record
      const inventoryItem = await supabase
        .from('inventory')
        .insert({
          transaction_id: transactionId,
          item_id: itemId,
          sku,
          customer_id: customerId,
          ...item,
          ...metafields
        })
        .select()
        .single();
      
      inventoryItems.push(inventoryItem);
    }
    
    // 4. Queue for label printing
    await queueLabelsForPrinting(inventoryItems);
    
    // 5. Sync to Shopify (async)
    await createShopifyProducts(inventoryItems);
    
    // 6. Create QuickBooks bill
    await createQuickBooksBill(customer, inventoryItems);
    
    // Commit transaction
    await supabase.rpc('commit_transaction', { id: transaction.id });
    
    return new Response(
      JSON.stringify({ success: true, items: inventoryItems }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    // Rollback transaction
    await supabase.rpc('rollback_transaction', { id: transaction.id });
    throw error;
  }
};
```

#### 2. Label Printing Service
**Current (Flask on Railway - `ai-docs/api-printer.py:13-80`):**
```python
@app.route('/create_labels', methods=['POST'])
def create_labels():
    products = request.json
    filename = generate_pdf(products)
    return send_file(filename, as_attachment=True)

def generate_pdf(products):
    # Custom 2x1 inch labels (line 23)
    # Uses reportlab with specific layout:
    # - Product name + size (8pt font, line 44-54)
    # - Condition + price (6pt font, line 57-59)
    # - Packaging (5pt font, line 62-64)
    # - Code39 barcode generation (line 66-77)
```

**New (Supabase Edge Function):**
```typescript
// supabase/functions/print-labels/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import PDFDocument from 'https://esm.sh/pdfkit@0.13.0';
import JsBarcode from 'https://esm.sh/jsbarcode@3.11.5';

serve(async (req: Request) => {
  const { inventoryIds } = await req.json();
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  
  // Fetch items from database
  const { data: items } = await supabase
    .from('inventory')
    .select(`
      *,
      brand:brands(name),
      customer:customers(name, email)
    `)
    .in('id', inventoryIds);
  
  // Generate PDF with 2x1 inch labels (matching Python implementation)
  const doc = new PDFDocument({
    size: [144, 72], // 2x1 inches in points (72 points = 1 inch)
    margin: 0
  });
  
  for (const item of items) {
    // Product name and size
    doc.fontSize(8).text(`${item.title} ${item.size_label}`, 0, 5, { align: 'center' });
    
    // Condition and price
    doc.fontSize(6).text(`${item.condition} $${item.list_price}`, 0, 15, { align: 'center' });
    
    // Packaging if exists
    if (item.packaging) {
      doc.fontSize(5).text(item.packaging, 0, 23, { align: 'center' });
    }
    
    // Generate barcode
    const canvas = createCanvas(140, 40);
    JsBarcode(canvas, item.sku, {
      format: 'CODE39',
      width: 0.5,
      height: 20,
      displayValue: false
    });
    
    doc.image(canvas.toBuffer(), 2, 30, { width: 140, height: 35 });
    
    // Double label for shoes
    if (item.is_shoes) {
      doc.addPage();
      // Repeat label content
    }
    
    doc.addPage();
  }
  
  const pdfBuffer = doc.end();
  
  return new Response(pdfBuffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="labels.pdf"'
    }
  });
});
```

#### 3. Customer Management
**New Customer Lookup Function:**
```typescript
// supabase/functions/customer-lookup/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req: Request) => {
  const { query } = await req.json();
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  
  const { data: customers } = await supabase
    .from('customers')
    .select('*')
    .or(`name.ilike.%${query}%,email.ilike.%${query}%,id_number.ilike.%${query}%`)
    .limit(10);
  
  return new Response(
    JSON.stringify(customers),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
```

#### 4. Metafield Resolver
```typescript
// supabase/functions/metafield-resolver/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req: Request) => {
  const { fieldName, category } = await req.json();
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  
  const { data: metafield } = await supabase
    .from('metafields')
    .select('*')
    .eq('field_name', fieldName)
    .eq('category', category)
    .single();
  
  return new Response(
    JSON.stringify(metafield),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
```

#### 5. SKU Generation
**Based on AppScript (`ai-docs/Code.gs:127-156`):**
```typescript
// supabase/functions/generate-sku/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

serve(async (req: Request) => {
  // Replicates generateSKU from Code.gs:127-134
  const generateSKU = (length = 12) => {
    let sku = '';
    const pool = '0123456789';
    for (let i = 0; i < length; i++) {
      sku += pool.charAt(Math.floor(Math.random() * pool.length));
    }
    return sku;
  };
  
  // Replicates generateItemId from Code.gs:140-146
  const generateItemId = () => {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 7);
    const counter = Math.floor(Math.random() * 1000);
    return `${timestamp}${randomString}${counter.toString().padStart(3, '0')}`;
  };
  
  // Replicates generateTransactionId from Code.gs:152-156
  const generateTransactionId = () => {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 7);
    return `${timestamp}${randomString}`;
  };
  
  return new Response(
    JSON.stringify({
      sku: generateSKU(),
      itemId: generateItemId(),
      transactionId: generateTransactionId()
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
```

#### 6. Shopify Metafields Sync
```typescript
// supabase/functions/sync-metafields/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req: Request) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  
  // Fetch metafields from Shopify
  const shopifyResponse = await fetch(
    `https://${Deno.env.get('SHOPIFY_STORE')}.myshopify.com/admin/api/2024-01/metafields.json`,
    {
      headers: {
        'X-Shopify-Access-Token': Deno.env.get('SHOPIFY_ACCESS_TOKEN') ?? '',
      }
    }
  );
  
  const { metafields } = await shopifyResponse.json();
  
  // Sync Size metafields (like in MetaFields sheet)
  const sizeMetafields = metafields.filter(m => m.namespace === 'custom.size');
  for (const field of sizeMetafields) {
    await supabase
      .from('metafields')
      .upsert({
        field_name: field.key,
        shopify_id: field.id,
        field_type: field.type,
        category: 'size'
      }, { onConflict: 'shopify_id' });
  }
  
  // Sync Collections (like in Collections sheet)
  const collectionsResponse = await fetch(
    `https://${Deno.env.get('SHOPIFY_STORE')}.myshopify.com/admin/api/2024-01/collections.json`,
    {
      headers: {
        'X-Shopify-Access-Token': Deno.env.get('SHOPIFY_ACCESS_TOKEN') ?? '',
      }
    }
  );
  
  const { collections } = await collectionsResponse.json();
  
  for (const collection of collections) {
    await supabase
      .from('collections')
      .upsert({
        title: collection.title,
        shopify_collection_id: `gid://shopify/Collection/${collection.id}`
      }, { onConflict: 'shopify_collection_id' });
  }
  
  return new Response(
    JSON.stringify({ 
      metafields_synced: sizeMetafields.length,
      collections_synced: collections.length 
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
```

### API Endpoints Design

```typescript
// API Route Structure (Next.js App Router)

// Customer endpoints
POST   /api/customers                 // Create customer
GET    /api/customers/search?q=       // Search customers
GET    /api/customers/:id             // Get customer details
PATCH  /api/customers/:id             // Update customer

// Inventory endpoints  
POST   /api/inventory                 // Create inventory items
GET    /api/inventory                 // List inventory (with filters)
PATCH  /api/inventory/:id             // Update item
POST   /api/inventory/bulk-upload     // Bulk create items
POST   /api/inventory/archive         // Archive items

// Transaction endpoints
POST   /api/transactions              // Process new transaction
GET    /api/transactions/:id          // Get transaction details
POST   /api/transactions/:id/receipt  // Generate receipt

// Printing endpoints
POST   /api/print/labels              // Generate label PDF
GET    /api/print/queue                // Get print queue
PATCH  /api/print/queue/:id           // Update print status

// Integration endpoints
POST   /api/sync/shopify              // Sync to Shopify
POST   /api/sync/quickbooks           // Sync to QuickBooks
GET    /api/sync/status/:id           // Check sync status

// Metafields endpoints
GET    /api/metafields                // Get all metafields
POST   /api/metafields/sync           // Sync from Shopify
```

### Real-time Subscriptions

```typescript
// Real-time inventory updates
const inventorySubscription = supabase
  .channel('inventory_changes')
  .on('postgres_changes', 
    { event: '*', schema: 'public', table: 'inventory' },
    (payload) => {
      // Update UI in real-time
      handleInventoryChange(payload);
    }
  )
  .subscribe();

// Real-time print queue updates
const printQueueSubscription = supabase
  .channel('print_queue')
  .on('postgres_changes',
    { event: '*', schema: 'public', table: 'print_queue' },
    (payload) => {
      // Update print status in UI
      handlePrintStatusChange(payload);
    }
  )
  .subscribe();
```

---

## Test Changes

### Unit Tests

```typescript
// tests/unit/sku-generation.test.ts
describe('SKU Generation', () => {
  it('should generate unique 12-digit SKU', () => {
    const sku1 = generateSKU();
    const sku2 = generateSKU();
    expect(sku1).toHaveLength(12);
    expect(sku1).not.toBe(sku2);
    expect(sku1).toMatch(/^\d{12}$/);
  });
});

// tests/unit/metafield-resolver.test.ts
describe('Metafield Resolution', () => {
  it('should resolve size name to metafield ID', async () => {
    const result = await resolveMetafields({ size: 'Medium' });
    expect(result.size_metafield_id).toBeDefined();
  });
  
  it('should handle missing metafields gracefully', async () => {
    const result = await resolveMetafields({ size: 'InvalidSize' });
    expect(result.size_metafield_id).toBeNull();
  });
});
```

### Integration Tests

```typescript
// tests/integration/transaction-flow.test.ts
describe('Transaction Processing Flow', () => {
  it('should process complete transaction', async () => {
    // 1. Create customer
    const customer = await createTestCustomer();
    
    // 2. Submit transaction
    const response = await fetch('/api/transactions', {
      method: 'POST',
      body: JSON.stringify({
        customerId: customer.id,
        items: [
          {
            brand: 'Amiri',
            productType: 'Jeans',
            title: 'MX1 Black Patch',
            size: '32',
            condition: 'Used A',
            cost: 200,
            listPrice: 400
          }
        ],
        paymentMethod: 'Cash'
      })
    });
    
    expect(response.status).toBe(200);
    const result = await response.json();
    
    // 3. Verify inventory created
    const inventory = await supabase
      .from('inventory')
      .select('*')
      .eq('transaction_id', result.transactionId);
    
    expect(inventory.data).toHaveLength(1);
    
    // 4. Verify print queue entry
    const printQueue = await supabase
      .from('print_queue')
      .select('*')
      .eq('inventory_id', inventory.data[0].id);
    
    expect(printQueue.data).toHaveLength(1);
  });
});
```

### E2E Tests

```typescript
// tests/e2e/pos-workflow.spec.ts
import { test, expect } from '@playwright/test';

test('Complete POS transaction workflow', async ({ page }) => {
  // 1. Navigate to POS
  await page.goto('/pos');
  
  // 2. Search and select customer
  await page.fill('[data-testid="customer-search"]', 'Zac Lobel');
  await page.click('[data-testid="customer-result-0"]');
  
  // 3. Add item details
  await page.selectOption('[data-testid="brand-select"]', 'Amiri');
  await page.selectOption('[data-testid="type-select"]', 'Jeans');
  await page.fill('[data-testid="item-description"]', 'MX1 Black Patch');
  await page.selectOption('[data-testid="size-select"]', '32');
  await page.selectOption('[data-testid="condition-select"]', 'Used A');
  await page.fill('[data-testid="cost-input"]', '200');
  await page.fill('[data-testid="price-input"]', '400');
  
  // 4. Submit transaction
  await page.click('[data-testid="submit-transaction"]');
  
  // 5. Verify success
  await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
  await expect(page.locator('[data-testid="print-labels-button"]')).toBeVisible();
});
```

### Performance Tests

```typescript
// tests/performance/bulk-upload.test.ts
describe('Bulk Upload Performance', () => {
  it('should handle 100 items in under 5 seconds', async () => {
    const items = generateTestItems(100);
    const startTime = Date.now();
    
    const response = await fetch('/api/inventory/bulk-upload', {
      method: 'POST',
      body: JSON.stringify({ items })
    });
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    expect(response.status).toBe(200);
    expect(duration).toBeLessThan(5000);
  });
});
```

---

## Self Validation

### Validation Checklist

#### Data Integrity
- [ ] All inventory items have unique SKUs
- [ ] Transaction IDs are unique and traceable
- [ ] Customer emails are validated before storage
- [ ] Metafield mappings are consistent with Shopify
- [ ] Price calculations maintain 2 decimal precision

#### Feature Parity
- [ ] Customer lookup with auto-fill works
- [ ] Brand syncs to Shopify vendor field
- [ ] Item type syncs to Shopify product type
- [ ] Packaging and condition appear as both variants and metafields
- [ ] Alias items are excluded from Shopify sync
- [ ] Bulk listings are properly flagged and viewable
- [ ] Shoe items generate double labels

#### Integration Validation
- [ ] Shopify products created with correct metafields
- [ ] QuickBooks bills generated with vendor info
- [ ] Label PDFs generate with correct barcode format
- [ ] Email receipts sent to customers
- [ ] Print queue processes asynchronously

#### Performance Metrics
- [ ] POS transaction completes in < 2 seconds
- [ ] Customer search returns results in < 500ms
- [ ] Label PDF generation completes in < 3 seconds
- [ ] Bulk upload of 50 items completes in < 10 seconds
- [ ] Database queries use proper indexes

#### Security Validation
- [ ] User authentication required for all operations
- [ ] Role-based access control implemented
- [ ] API rate limiting in place
- [ ] SQL injection prevention verified
- [ ] XSS protection enabled
- [ ] CORS properly configured

### Monitoring & Observability

```typescript
// Implement monitoring for critical operations
interface MetricsCollector {
  // Transaction metrics
  transactionProcessingTime: Histogram;
  transactionSuccessRate: Counter;
  transactionErrorRate: Counter;
  
  // Integration metrics
  shopifySyncSuccess: Counter;
  shopifySyncFailure: Counter;
  quickbooksSyncSuccess: Counter;
  quickbooksSyncFailure: Counter;
  
  // System metrics
  databaseConnectionPool: Gauge;
  apiRequestDuration: Histogram;
  printQueueLength: Gauge;
}

// Error tracking
interface ErrorTracking {
  captureException(error: Error, context?: any): void;
  captureMessage(message: string, level: 'info' | 'warning' | 'error'): void;
  setUser(user: { id: string; email: string }): void;
  setContext(key: string, context: any): void;
}
```

### Rollback Strategy

```sql
-- Database migration rollback scripts
-- Each migration should have corresponding rollback

-- Example: Rollback inventory table
DROP TABLE IF EXISTS inventory CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS brands CASCADE;
DROP TABLE IF EXISTS product_types CASCADE;
DROP TABLE IF EXISTS metafields CASCADE;
DROP TABLE IF EXISTS collections CASCADE;
DROP TABLE IF EXISTS print_queue CASCADE;
DROP TABLE IF EXISTS audit_log CASCADE;
```

### Data Migration Validation

```typescript
// Validate migrated data integrity
async function validateMigration() {
  // 1. Check row counts match
  const oldInventoryCount = await getGoogleSheetsRowCount();
  const newInventoryCount = await supabase
    .from('inventory')
    .select('count')
    .single();
  
  assert(oldInventoryCount === newInventoryCount.count);
  
  // 2. Verify critical fields migrated
  const sampleCheck = await supabase
    .from('inventory')
    .select('*')
    .limit(100);
  
  for (const item of sampleCheck.data) {
    assert(item.sku !== null);
    assert(item.transaction_id !== null);
    assert(item.customer_id !== null);
    assert(item.cost > 0);
    assert(item.list_price >= item.cost);
  }
  
  // 3. Verify relationships intact
  const orphanedItems = await supabase
    .from('inventory')
    .select('id')
    .is('customer_id', null);
  
  assert(orphanedItems.data.length === 0);
}
```

---

## Implementation Timeline

### Phase 1: Foundation (Day 1-2)
- Clone next-supabase-starter from GitHub
- Set up Supabase project
- Create database schema and run migrations
- Deploy initial Edge Functions structure
- Configure environment variables

### Phase 2: Data Migration (Day 3)
- Import historical data from Inventory.csv
- Extract and create customer records
- Populate brands and product types
- Verify data integrity
- Create data validation reports

### Phase 3: Core Features (Day 4-7)
- Build POS interface using starter template components
- Implement customer search/autocomplete
- Create inventory entry forms
- Set up real-time subscriptions
- Deploy all Edge Functions

### Phase 4: Integrations (Day 8-10)
- Shopify product sync Edge Function
- QuickBooks bill creation Edge Function
- Test label printing Edge Function
- Implement bulk operations
- Add alias/archive functionality

### Phase 5: Testing & Deployment (Day 11-14)
- End-to-end testing
- Performance optimization
- Security audit
- Production deployment
- Staff training and documentation

---

## Questions for Clarification

1. **Authentication**: Should employees have individual accounts or share a POS account?
2. **Offline Mode**: Is offline capability needed for the POS?
3. **Receipt Printing**: Physical receipt printer integration needed?
4. **Barcode Scanning**: Hardware barcode scanner support required?
5. **Multi-location**: Plans for multiple store locations?
6. **Returns/Refunds**: How should returns be handled?
7. **Reporting**: What reports are needed beyond current system?
8. **Mobile Support**: Need for mobile/tablet POS interface?
9. **Inventory Alerts**: Low stock or high-value item notifications?
10. **API Access**: External API access for partners/integrations?

---

## n8n Workflow Migration Notes

### Current n8n Workflow (`ai-docs/Kopel Thirftshop inventory - v5.3live.json`)
The n8n workflow currently handles:
1. **Google Sheets Trigger** (node id: 6d4b60cb): Polls inventory sheet every minute
2. **QuickBooks Vendor Check** (node id: 59fe72e5): Searches for existing vendor
3. **Conditional Logic** (node id: f0248805): If vendor exists logic
4. **QuickBooks Vendor Creation** (node id: 105830d5): Creates new vendor if needed

### Migration to Supabase Edge Functions
These n8n nodes will be replaced by:
- **Real-time triggers**: Supabase database triggers instead of polling
- **sync-quickbooks function**: Handles vendor creation/lookup
- **Database transactions**: Replace n8n's workflow with SQL transactions
- **Event-driven architecture**: Database changes trigger Edge Functions automatically

Example migration:
```typescript
// Replace n8n Google Sheets trigger with Supabase trigger
CREATE OR REPLACE FUNCTION on_inventory_insert()
RETURNS TRIGGER AS $$
BEGIN
  -- Call Edge Function when new inventory added
  PERFORM net.http_post(
    url := supabase_url || '/functions/v1/sync-quickbooks',
    body := jsonb_build_object('record', NEW)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER inventory_insert_trigger
AFTER INSERT ON inventory
FOR EACH ROW
EXECUTE FUNCTION on_inventory_insert();
```

---

## Next Steps

1. **Review & Approve**: Review this specification and provide feedback
2. **Repository Setup**: Clone next-supabase-starter and initialize project
3. **Environment Setup**: Create Supabase project and configure environments
4. **Development Start**: Begin Phase 1 implementation
5. **Weekly Reviews**: Schedule weekly progress reviews

---

## Technical Stack Summary

### Starter Template Base
- **Repository**: https://github.com/maximilian-V/next-supabase-starter
- **Pre-configured**: Authentication, TypeScript, Tailwind CSS
- **Structure**: Next.js App Router with Supabase integration

### Frontend (from starter template)
- Next.js (version from starter)
- TypeScript (pre-configured)
- Tailwind CSS (pre-configured)
- Supabase Auth UI components
- React Hook Form (to add)
- TanStack Query (if not in starter)
- Zustand or Context API for state

### Backend
- Supabase PostgreSQL Database
- Supabase Edge Functions (Deno runtime)
- Supabase Auth (pre-configured in starter)
- Supabase Realtime subscriptions
- Supabase Storage for PDFs/documents

### Integrations
- Shopify Admin API
- QuickBooks API
- PDF Generation (migrated to Edge Function)

### Edge Functions Setup
```bash
# Deploy Edge Functions
supabase functions deploy process-invoice
supabase functions deploy print-labels
supabase functions deploy customer-lookup
supabase functions deploy import-csv-data
supabase functions deploy sync-shopify
supabase functions deploy sync-quickbooks
supabase functions deploy sync-metafields
supabase functions deploy metafield-resolver
supabase functions deploy generate-sku
supabase functions deploy bulk-upload
supabase functions deploy archive-items
```

### Development Tools
- Supabase CLI for local development
- Deno for Edge Functions
- ESLint + Prettier (from starter)
- GitHub Actions (CI/CD)

### Monitoring
- Supabase Dashboard (built-in)
- Edge Function logs
- Database performance monitoring
- Error tracking (to be configured)

---

## Data Import Scripts

### Initial Customer Import
```sql
-- Extract unique customers from CSV import
INSERT INTO customers (name, email, phone, id_number, created_at)
SELECT DISTINCT ON (email) 
  name,
  email,
  phone,
  COALESCE(phone, '') as id_number, -- Using phone as ID for historical data
  COALESCE(timestamp::timestamptz, NOW()) as created_at
FROM temp_inventory_import
WHERE email IS NOT NULL AND email != ''
ON CONFLICT (email) DO NOTHING;

-- Update transaction counts
UPDATE customers c
SET transaction_count = (
  SELECT COUNT(DISTINCT transaction_id)
  FROM inventory i
  WHERE i.customer_id = c.id
),
total_spent = (
  SELECT COALESCE(SUM(cost), 0)
  FROM inventory i
  WHERE i.customer_id = c.id
);
```

### Brand Extraction
```sql
-- Extract unique brands from inventory
INSERT INTO brands (name)
SELECT DISTINCT title_parts[1] 
FROM (
  SELECT string_to_array(title, ' ') as title_parts
  FROM temp_inventory_import
) t
WHERE array_length(title_parts, 1) > 0
ON CONFLICT (name) DO NOTHING;
```

---

*Document Version: 2.0*  
*Last Updated: 2025-01-12*  
*Status: Ready for Implementation*