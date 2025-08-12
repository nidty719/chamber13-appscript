# Chamber 13 Inventory System Update Plan
## Meeting Date: August 11, 2025
## Client: Zvi Levin - Chamber 13 NYC

---

## 📋 REQUESTED CHANGES - SUMMARY

### 1. **Entry Field Reorganization**
- Move **Brand** to first field (syncs to Shopify vendor)
- Add **Item Type** as second field (syncs to Shopify product type)
- Add **Free-form Item Description** field (e.g., "MX1 black patch")
- Add optional **Description Notes** field for damage/special conditions

### 2. **Metafield Updates**
- **Packaging** - Add as variant AND metafield (like Size)
- **Condition** - Add as variant AND metafield with new values:
  - New with tags
  - New without tags
  - Used A+, Used A, Used B+, Used B, Used C+, Used C, Used D, Used F

### 3. **Customer Management System**
- Create **Customer Database** sheet
- Implement dropdown selection for Name, Email, ID
- Auto-populate all fields when one is selected
- Replace "Phone" with "ID Number" field
- Initial data from June 2025 onwards (current inventory sheet)

### 4. **Field Removals**
- Remove: Fabric, Age Group, Neckline, Target Gender auto-population
- Keep: Collections, Bulk Listings, Color

### 5. **Alias Feature**
- Add "Alias" checkbox/button
- When checked: Item uploads to separate sheet (not Shopify)
- Auto-archives from main inventory

### 6. **Minor Adjustments**
- Maintain dual output for Size (variant + metafield)
- Keep shoes checkbox (prints 2 labels)
- Update column headers appropriately

---

## 🔧 TECHNICAL IMPLEMENTATION PLAN

### Phase 1: Database Setup (Week 1)
1. **Create Customer Database**
   - New Google Sheet tab: "Customers"
   - Columns: Name, Email, ID Number, Date Added, Transaction Count
   - Import historical data from June 2025 inventory
   - Remove duplicates and standardize entries

2. **Create Alias Storage**
   - New Google Sheet tab: "Aliased Items"
   - Mirror inventory sheet structure
   - Add archive date column

### Phase 2: AppScript Updates (Week 1-2)
1. **Update Column Configuration**
   ```javascript
   // New column order
   COL_INV_BRAND = 1;
   COL_INV_ITEM_TYPE = 2;
   COL_INV_ITEM_DESCRIPTION = 3;
   COL_INV_DESCRIPTION_NOTES = 4;
   COL_INV_SIZE = 5;
   COL_INV_PACKAGING = 6;
   COL_INV_CONDITION = 7;
   // etc...
   ```

2. **Customer Lookup Functions**
   - Auto-complete dropdown functionality
   - Cross-reference validation
   - Duplicate prevention logic

3. **Alias Processing**
   - New function: `processAliasItem()`
   - Archive logic
   - Sheet transfer mechanism

### Phase 3: N8N Workflow Updates (Week 2)
1. **Modify Shopify Product Creation**
   - Add vendor field mapping (Brand)
   - Add product type mapping (Item Type)
   - Update metafield assignments

2. **QuickBooks Integration**
   - Update vendor creation with ID field
   - Modify bill generation for new fields

3. **Email Receipt Updates**
   - Include new condition grades
   - Update formatting for packaging info

### Phase 4: UI/UX Improvements (Week 2-3)
1. **POS Sheet Updates**
   - Rearrange input fields
   - Add customer dropdown
   - Update validation rules

2. **Inventory Sheet Updates**
   - New column headers
   - Conditional formatting for alias items
   - Customer data validation

### Phase 5: Testing & Deployment (Week 3)
1. **Test Scenarios**
   - Customer lookup and auto-fill
   - Alias item processing
   - Shopify sync with new fields
   - QuickBooks bill creation
   - Label printing

2. **Data Migration**
   - Backup current system
   - Migrate customer data
   - Update existing formulas

---

## 💰 PRICING OPTIONS

### Option 1: Hourly Rate
**Rate:** $125/hour
**Estimated Hours:** 40-50 hours
**Total Estimate:** $5,000 - $6,250

**Breakdown:**
- Database Setup & Design: 8 hours
- AppScript Development: 16 hours
- N8N Workflow Updates: 8 hours
- Testing & Debugging: 8 hours
- Documentation & Training: 4 hours
- Buffer for revisions: 6 hours

### Option 2: Fixed Project Price
**Total Price:** $5,500

**Includes:**
- All features listed in scope
- 30-day post-launch support
- Documentation & training materials
- One round of minor revisions

**Payment Schedule:**
- 40% upon approval ($2,200)
- 40% upon testing completion ($2,200)
- 20% upon final delivery ($1,100)

---

## 📄 SCOPE OF WORK

### Deliverables:
1. ✅ Updated Google Apps Script with all new functionality
2. ✅ Modified N8N workflow (v5.4)
3. ✅ Customer database with historical data
4. ✅ Alias item management system
5. ✅ Updated POS and Inventory sheets
6. ✅ Documentation for new features
7. ✅ Training session (1 hour via Zoom)

### Timeline:
- **Week 1:** Database setup, initial AppScript changes
- **Week 2:** N8N updates, integration testing
- **Week 3:** Final testing, deployment, training

### Exclusions:
- Changes to label printer API
- Modifications to Shopify store structure
- QuickBooks account configuration
- Additional features not listed in scope

### Support:
- 30 days of bug fixes post-launch
- Email support for questions
- One training session included

---

## 🚀 NEXT STEPS

1. **Client Review:** Please review this proposal and confirm requirements
2. **Approval:** Sign off on either hourly or fixed pricing
3. **Kickoff:** Schedule implementation start date
4. **Access:** Provide necessary credentials and permissions

---

## 📞 CONTACT

**Noah Wasserman**
- Email: [Your Email]
- Phone: [Your Phone]

*This proposal is valid for 30 days from the date of issue.*