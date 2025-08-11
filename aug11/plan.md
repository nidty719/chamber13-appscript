# Kopel Thriftshop Inventory System - Implementation Plan & Proposal

## Executive Summary

This document outlines the comprehensive updates required for the Kopel Thriftshop inventory management system based on the requirements discussed with Zvi Levin. The project involves restructuring the Google Sheets inventory system, implementing a customer management database, and updating both the Google Apps Script and n8n workflow integrations.

## Project Overview

**Client:** Kopel Thriftshop  
**Project Duration:** 3 weeks  
**Support Period:** 30 days post-deployment

---

## Implementation Plan

### Phase 1: Inventory Sheet Restructuring

**Timeline: Week 1**  
**Priority: High**

#### 1.1 Column Order Reorganization

**Brand/Vendor Field**

*   Move to first position in data entry
*   Sync with Shopify vendor field
*   Implement dropdown with existing vendors

**Item Type Field**

*   Position as second field
*   Pull from Shopify product type
*   Examples: Jeans, T-shirt, Hoodie, Long sleeve, Crew neck

**Item Description Fields**

*   Add free-form name/description field (position 3)
*   Format: "Style/Model Description" (e.g., "MX1 black patch")
*   Add optional description append field for special notes
*   Use cases: damage notation, holes, special conditions

#### 1.2 Variant & Metafield Configuration

**Size Configuration** (Keep existing)

*   Maintain as both variant and metafield
*   Continue current implementation

**Packaging Configuration** (New)

*   Implement as both variant and metafield
*   Mirror Size field implementation
*   Add to product variant options
*   Create corresponding metafield

**Condition Configuration** (Updated)

*   Implement as both variant and metafield
*   New dropdown values:

#### 1.3 Archive/Alias System

**Alias Checkbox Column**

*   Add to inventory sheet
*   Triggers archive process when checked

**Archive Functionality**

*   Auto-archive products in Shopify when Alias is checked
*   Move item data to separate "Archived Items" sheet
*   Maintain historical record

**Archive Sheet Structure**

*   Mirror inventory sheet columns
*   Add archive date timestamp
*   Add archive reason field

#### 1.4 Field Removal & Optimization

**Fields to Remove:**

*   Fabric ID & Type
*   Age Group ID & Type
*   Neckline ID & Type
*   Target Gender ID & Type

**Fields to Keep:**

*   Color (optional, keep existing functionality)
*   Collections (maintain current implementation)
*   Bulk Listings (keep existing)

**Disable Features:**

*   Turn off automatic field population for metadata

---

### Phase 2: Customer Management System

**Timeline: Week 1-2**  
**Priority: High**

#### 2.1 Customer Database Creation

**New "Customers" Sheet Structure:**

```
| Customer Name | Email | ID Number | Date Added | Last Transaction | Total Purchases |
```

**Data Migration:**

*   Import all customer data from June 2024 onwards
*   Convert phone numbers to ID numbers where applicable
*   Clean and standardize names (handle double spaces, special characters)

#### 2.2 Dropdown Integration

**Implementation Features:**

**Searchable Dropdowns**

*   Type-ahead search functionality
*   Filter as you type
*   Show recent customers first

**Auto-Population Logic**

*   Select Name → Auto-fill Email and ID
*   Select Email → Auto-fill Name and ID
*   Select ID → Auto-fill Name and Email

**New Customer Creation**

*   "Add New Customer" option in dropdown
*   Inline form for quick entry
*   Automatic addition to customer database

#### 2.3 Data Validation

**ID Number Format**

*   Validate ID number format
*   Prevent duplicate IDs
*   Handle legacy phone number entries

**Email Validation**

*   Verify email format
*   Check for duplicates
*   Handle special cases (e.g., business emails)

---

### Phase 3: n8n Workflow Updates

**Timeline: Week 2**  
**Priority: Medium**

#### 3.1 Field Mapping Updates

**Update Node: "Google Sheets Trigger"**

*   Adjust for new column positions
*   Map Brand to vendor field
*   Map Item Type to product type

**Update Node: "Code" (Transaction Processing)**

```javascript
// Updated field mapping
let lineItem = {
  "DetailType": "AccountBasedExpenseLineDetail",
  "Amount": item['Cost'],
  "Description": `Brand: ${item['Brand']}, ` +
        `Type: ${item['Item Type']}, ` +
        `Item: ${item['Item Description']}, ` +
        `Size: ${item['Size']}, ` +
        `Packaging: ${item['Packaging']}, ` +
        `Condition: ${item['Condition']}, ` +
        `Payment Method: ${item['Payment Method']}, ` +
        `SKU: ${item['SKU']}, ` +
        `Transaction ID: ${item['Transaction ID']}`,
  "AccountBasedExpenseLineDetail": {
    "AccountRef": { "value": "153" }
  }
};
```

#### 3.2 Shopify Product Creation Updates

**Update Node: "Shopify Add Product"**

*   Modify title generation:
*   Add packaging as variant option
*   Add condition as variant option
*   Update metafield mappings

#### 3.3 Customer Processing Updates

**New Node: "Customer Lookup"**

*   Query customer database
*   Match by ID number (primary)
*   Fallback to email matching
*   Create customer if not exists

**Update Node: "Check for vendor"**

*   Use ID number instead of phone
*   Implement fuzzy matching for names
*   Handle special characters properly

#### 3.4 Archive Processing

**New Node: "Process Alias Items"**

*   Trigger: Alias checkbox = true
*   Actions:
    1.  Archive product in Shopify
    2.  Move to Archive sheet
    3.  Update status in main sheet
    4.  Skip Shopify upload

---

### Phase 4: Google Apps Script Updates

**Timeline: Week 2-3**  
**Priority: High**

#### 4.1 Column Configuration Updates

```javascript
// Updated column configuration
var COL_INV_BRAND = 1;           // NEW - First column
var COL_INV_ITEM_TYPE = 2;       // NEW - Second column  
var COL_INV_ITEM_DESC = 3;       // NEW - Item description
var COL_INV_ITEM_NOTES = 4;      // NEW - Additional notes
var COL_INV_CUSTOMER_NAME = 5;   // Moved
var COL_INV_CUSTOMER_EMAIL = 6;  // Moved
var COL_INV_CUSTOMER_ID = 7;     // RENAMED from PHONE
var COL_INV_DATE = 8;            // Moved
var COL_INV_SIZE = 9;            
var COL_INV_PACKAGING = 10;      // Now variant + metafield
var COL_INV_CONDITION = 11;      // Now variant + metafield
var COL_INV_SHOES = 12;
var COL_INV_PAYMENT_METHOD = 13;
var COL_INV_COST = 14;
var COL_INV_LIST_PRICE = 15;
var COL_INV_COLOR_LABEL = 16;    // Keep optional
var COL_INV_COLOR_ID = 17;       // Keep optional
var COL_INV_COLLECTIONS_ID = 18;
var COL_INV_BULK_LISTING = 19;
var COL_INV_ALIAS = 20;          // NEW - Archive trigger
var COL_INV_SKU = 21;
var COL_INV_TRANSACTION_ID = 22;
var COL_INV_ITEM_ID = 23;
var COL_INV_UPLOADED = 24;
var COL_INV_PRINT = 25;
```

#### 4.2 Customer Management Functions

```javascript
/**
 * Get customer data from Customers sheet
 * @return {Object} Customer lookup maps
 */
function getCustomerLookups() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var customersSheet = ss.getSheetByName('Customers');
  var customersByName = {};
  var customersByEmail = {};
  var customersById = {};
  
  if (customersSheet && customersSheet.getLastRow() > 1) {
    var data = customersSheet.getRange(2, 1, 
      customersSheet.getLastRow() - 1, 3).getValues();
    
    data.forEach(function(row) {
      var name = row[0];
      var email = row[1]; 
      var id = row[2];
      
      if (name && email && id) {
        var customer = {name: name, email: email, id: id};
        customersByName[name] = customer;
        customersByEmail[email] = customer;
        customersById[id] = customer;
      }
    });
  }
  
  return {
    byName: customersByName,
    byEmail: customersByEmail,
    byId: customersById
  };
}

/**
 * Add or update customer in database
 */
function updateCustomerDatabase(name, email, id) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var customersSheet = ss.getSheetByName('Customers');
  
  if (!customersSheet) {
    customersSheet = createCustomersSheet();
  }
  
  // Check if customer exists
  var customers = getCustomerLookups();
  var exists = customers.byId[id] || 
                customers.byEmail[email];
  
  if (!exists) {
    // Add new customer
    var newRow = [name, email, id, new Date(), 
                  new Date(), 1];
    customersSheet.appendRow(newRow);
  } else {
    // Update last transaction date
    // Implementation here
  }
}
```

#### 4.3 Archive/Alias Processing

```javascript
/**
 * Process items marked as alias
 */
function processAliasItems() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var inventorySheet = ss.getSheetByName('Inventory');
  var archiveSheet = ss.getSheetByName('Archived Items');
  
  if (!archiveSheet) {
    archiveSheet = createArchiveSheet();
  }
  
  var data = inventorySheet.getDataRange().getValues();
  var rowsToArchive = [];
  
  for (var i = 1; i < data.length; i++) {
    if (data[i][COL_INV_ALIAS - 1] === true) {
      // Archive in Shopify (via API call)
      archiveInShopify(data[i][COL_INV_SKU - 1]);
      
      // Add archive timestamp
      data[i].push(new Date());
      
      // Move to archive sheet
      archiveSheet.appendRow(data[i]);
      
      // Mark for deletion from inventory
      rowsToArchive.push(i + 1);
    }
  }
  
  // Remove archived rows from inventory
  for (var j = rowsToArchive.length - 1; j >= 0; j--) {
    inventorySheet.deleteRow(rowsToArchive[j]);
  }
}
```

#### 4.4 Updated processInvoice3() Function

Key changes:

*   Read brand and item type from new positions
*   Implement customer dropdown data
*   Handle packaging and condition as variants
*   Check for alias flag
*   Use ID numbers instead of phone

---

### Phase 5: Testing & Deployment

**Timeline: Week 3**  
**Priority: Critical**

#### 5.1 Unit Testing

**Test Cases:**

*   Brand field syncs to Shopify vendor
*   Item type syncs to Shopify product type
*   Packaging shows as variant and metafield
*   Condition shows as variant and metafield
*   Customer dropdown auto-populates correctly
*   ID number validation works
*   Alias items are archived properly
*   Removed fields no longer appear

#### 5.2 Integration Testing

**End-to-End Workflows:**

*   Complete purchase entry to Shopify upload
*   QuickBooks bill creation with ID numbers
*   Customer creation and lookup
*   Archive process for alias items
*   Email receipt generation
*   Label printing with new fields

#### 5.3 User Acceptance Testing

**Training Topics:**

*   New field order and data entry flow
*   Customer dropdown usage
*   Alias/archive functionality
*   Condition grading system
*   Packaging options

**Documentation:**

*   User guide for new features
*   Field mapping reference
*   Troubleshooting guide
*   Video tutorials (optional)

---

## Pricing Proposal

### Option 1: Fixed Project Price

**Total: $4,500**

**Breakdown by Phase:**

| Phase | Description | Cost |
| --- | --- | --- |
| Phase 1 | Inventory Sheet Restructuring | $800 |
| Phase 2 | Customer Management System | $1,200 |
| Phase 3 | n8n Workflow Updates | $900 |
| Phase 4 | Apps Script Updates | $1,100 |
| Phase 5 | Testing & Deployment | $500 |
| **Total** |   | **$4,500** |

**Payment Schedule:**

*   40% upon contract signing ($1,800)
*   30% at Phase 3 completion ($1,350)
*   30% at project completion ($1,350)

### Option 2: Hourly Rate

**Rate:** $125/hour  
**Estimated Hours:** 35-40 hours  
**Estimated Total:** $4,375 - $5,000

**Billing:**

*   Weekly invoicing
*   Detailed time tracking provided
*   Net 15 payment terms

---

## Scope of Work

### Included Services

**Development & Implementation**

*   All features specified in Phases 1-4
*   Code updates for Apps Script and n8n
*   Database creation and migration
*   Integration testing

**Quality Assurance**

*   Unit testing of all functions
*   Integration testing
*   User acceptance testing support
*   Bug fixes discovered during development

**Documentation**

*   Technical documentation
*   User guides
*   Field mapping reference
*   Change log

**Training & Support**

*   One 2-hour training session
*   30 days post-deployment support
*   Email support for questions
*   Bug fixes within support period

### Exclusions

*   Features not specified in this document
*   Future enhancements beyond initial scope
*   Third-party API changes or deprecations
*   Data migration prior to June 2024
*   Ongoing maintenance after 30-day period
*   Custom reporting beyond current capabilities
*   Integration with new third-party services

### Assumptions

1.  Access to all necessary accounts (Google, Shopify, QuickBooks, n8n)
2.  Existing integrations remain functional
3.  No major API changes during development
4.  Client availability for feedback and testing
5.  Current data structure is accurate
6.  Backup procedures are in place

---

## Timeline & Milestones

### Week 1 (Days 1-5)

*   **Day 1-2:** Environment setup and access verification
*   **Day 3-4:** Phase 1 - Sheet restructuring
*   **Day 5:** Phase 2 - Customer database design

### Week 2 (Days 6-10)

*   **Day 6-7:** Phase 2 - Customer management implementation
*   **Day 8-9:** Phase 3 - n8n workflow updates
*   **Day 10:** Phase 4 - Begin Apps Script updates

### Week 3 (Days 11-15)

*   **Day 11-12:** Phase 4 - Complete Apps Script updates
*   **Day 13:** Phase 5 - Testing and bug fixes
*   **Day 14:** User acceptance testing
*   **Day 15:** Deployment and training

### Post-Deployment

*   **Days 16-45:** 30-day support period
*   **Day 20:** Follow-up call
*   **Day 45:** Support period ends

---

## Risk Management

### Identified Risks

**API Changes**

*   Risk: Shopify/QuickBooks API modifications
*   Mitigation: Monitor API changelogs, implement error handling

**Data Migration Issues**

*   Risk: Inconsistent historical data
*   Mitigation: Data validation scripts, manual review process

**User Adoption**

*   Risk: Resistance to new workflow
*   Mitigation: Comprehensive training, gradual rollout option

**Integration Conflicts**

*   Risk: Conflicts between systems
*   Mitigation: Thorough testing, rollback plan

### Contingency Plans

*   Rollback procedure documented
*   Backup of current system before changes
*   Phased deployment option available
*   Extended support available if needed

---

## Success Criteria

### Technical Success

*   All specified features implemented
*   Zero critical bugs in production
*   Performance equal or better than current
*   All integrations functional

### Business Success

*   Reduced data entry time
*   Improved data accuracy
*   Successful customer tracking
*   Streamlined archive process

### User Success

*   Users trained on new features
*   Positive user feedback
*   Adoption of new workflow
*   Reduced support requests

---

## Communication Plan

### During Development

*   Weekly status updates via email
*   Immediate notification of blockers
*   Access to project tracking dashboard
*   Scheduled check-in calls as needed

### Testing Phase

*   Daily updates during testing
*   Issue tracking spreadsheet
*   Priority ranking for fixes
*   User feedback collection

### Post-Deployment

*   Daily check-ins for first week
*   Weekly reports during support period
*   Documentation of issues and resolutions
*   Knowledge transfer sessions

---

## Acceptance & Sign-off

### Client Approval

By approving this plan, the client acknowledges:

1.  Understanding of all proposed changes
2.  Agreement with timeline and milestones
3.  Acceptance of pricing structure
4.  Understanding of scope and exclusions

**Client Representative:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_  
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

**Developer:** Noah Wasserman  
**Date:** \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_

---

## Appendices

### A. Technical Specifications

*   Current system architecture diagram
*   Proposed system architecture
*   Data flow diagrams
*   API endpoint documentation

### B. Sample Mockups

*   New inventory sheet layout
*   Customer management interface
*   Archive sheet structure

### C. Reference Materials

*   Shopify API documentation links
*   QuickBooks API reference
*   Google Apps Script resources
*   n8n workflow documentation

---

## Contact Information

**Developer**  
Noah Wasserman  
\[Contact Information\]

**Client**  
Zvi Levin  
Kopel Thriftshop  
\[Contact Information\]

---

_This document represents the complete implementation plan and agreement for the Kopel Thriftshop Inventory System updates. Any changes to this scope will require written amendment and may affect timeline and pricing._

```
Brand + Item Type + Item Description + Condition + Packaging
```

```
- New with tags
- New without tags
- Used A+
- Used A
- Used B+
- Used B
- Used C+
- Used C
- Used D
- Used F
```