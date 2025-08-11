/**
 * @OnlyCurrentDoc
 *
 * The above comment directs App Script to limit the scope of file authorization
 * to only the current document.
 */

// ===============================================================
//
//               COLUMN CONFIGURATION FOR INVENTORY SHEET
//
//  IMPORTANT: These numbers MUST match the column order in your
//             "Inventory" sheet.
//
// ===============================================================
// NEW COLUMN ORDER - Phase 1 Restructuring
var COL_INV_BRAND = 1;           // NEW - Brand/Vendor field (first position)
var COL_INV_ITEM_TYPE = 2;       // NEW - Item Type field (second position)
var COL_INV_ITEM_DESC = 3;       // NEW - Item description field (third position)
var COL_INV_ITEM_NOTES = 4;      // NEW - Additional notes field (fourth position)
var COL_INV_CUSTOMER_NAME = 5;   // Moved from position 1
var COL_INV_CUSTOMER_EMAIL = 6;  // Moved from position 2
var COL_INV_CUSTOMER_ID = 7;     // RENAMED from PHONE (was position 3)
var COL_INV_DATE = 8;            // Moved from position 4
var COL_INV_SIZE = 9;            // Moved from position 6
var COL_INV_PACKAGING = 10;      // Moved - now variant + metafield
var COL_INV_CONDITION = 11;      // Moved - now variant + metafield
var COL_INV_SHOES = 12;          // Moved from position 9
var COL_INV_PAYMENT_METHOD = 13; // Moved from position 10
var COL_INV_COST = 14;           // Moved from position 11
var COL_INV_LIST_PRICE = 15;     // Moved from position 12

// --- Keep optional fields ---
var COL_INV_COLOR_LABEL = 16;    // Keep optional (moved from 16)
var COL_INV_COLOR_ID = 17;       // Keep optional (moved from 17)
var COL_INV_COLLECTIONS_ID = 18; // Keep (moved from 27)
var COL_INV_BULK_LISTING = 19;   // Keep (moved from 29)
var COL_INV_ALIAS = 20;          // NEW - Archive trigger checkbox

// --- System and Tracking columns ---
var COL_INV_SKU = 21;            // Moved from position 30
var COL_INV_TRANSACTION_ID = 22; // Moved from position 31
var COL_INV_ITEM_ID = 23;        // Moved from position 32
var COL_INV_UPLOADED = 24;       // Moved from position 33
var COL_INV_PRINT = 25;          // Moved from position 34

// --- Size metafield columns (keeping for Size variant+metafield) ---
var COL_INV_SIZE_ID = 26;        // Keep for Size metafield
var COL_INV_SIZE_TYPE = 27;      // Keep for Size metafield

// --- Packaging metafield columns (NEW - implementing as variant+metafield like Size) ---
var COL_INV_PACKAGING_ID = 28;   // NEW - Packaging metafield ID
var COL_INV_PACKAGING_TYPE = 29; // NEW - Packaging metafield type

// --- Condition metafield columns (NEW - implementing as variant+metafield like Size) ---
var COL_INV_CONDITION_ID = 30;   // NEW - Condition metafield ID
var COL_INV_CONDITION_TYPE = 31; // NEW - Condition metafield type

// REMOVED FIELDS (as per Phase 1.4):
// - COL_INV_FABRIC_ID and COL_INV_FABRIC_TYPE
// - COL_INV_AGE_GROUP_ID and COL_INV_AGE_GROUP_TYPE  
// - COL_INV_NECKLINE_ID and COL_INV_NECKLINE_TYPE
// - COL_INV_TARGET_GENDER_ID and COL_INV_TARGET_GENDER_TYPE
// - COL_INV_COLOR_TYPE (keeping only COLOR_LABEL and COLOR_ID)
// - COL_INV_COLLECTIONS_TYPE (keeping only COLLECTIONS_ID)
// - COL_INV_SIZE_LABEL (redundant with COL_INV_SIZE)


// This should point to a cell in your POS sheet that has the payment method dropdown
var CEL_PAYMENT_METHOD = "P22";

// Global counter for unique IDs - using var instead of let to avoid redeclaration issues
var counter = 0;

// ===============================================================
//
//                  CUSTOMER MANAGEMENT FUNCTIONS
//                          (Phase 2)
//
// ===============================================================

/**
 * Creates the Customers sheet with proper structure
 * @return {Sheet} The created or existing Customers sheet
 */
function createCustomersSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var customersSheet = ss.getSheetByName('Customers');
  
  if (!customersSheet) {
    customersSheet = ss.insertSheet('Customers');
    
    // Set up headers for customer database
    var headers = [
      'Customer Name',
      'Email', 
      'ID Number',
      'Date Added',
      'Last Transaction',
      'Total Purchases'
    ];
    
    customersSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    
    // Format headers
    customersSheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#f0f0f0');
      
    // Set column widths
    customersSheet.setColumnWidth(1, 200); // Customer Name
    customersSheet.setColumnWidth(2, 250); // Email
    customersSheet.setColumnWidth(3, 120); // ID Number
    customersSheet.setColumnWidth(4, 120); // Date Added
    customersSheet.setColumnWidth(5, 120); // Last Transaction
    customersSheet.setColumnWidth(6, 120); // Total Purchases
  }
  
  return customersSheet;
}

/**
 * Get customer data from Customers sheet for efficient lookups
 * @return {Object} Customer lookup maps
 */
function getCustomerLookups() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var customersSheet = ss.getSheetByName('Customers');
  var customersByName = {};
  var customersByEmail = {};
  var customersById = {};
  
  if (customersSheet && customersSheet.getLastRow() > 1) {
    var data = customersSheet.getRange(2, 1, customersSheet.getLastRow() - 1, 6).getValues();
    
    data.forEach(function(row) {
      var name = row[0];
      var email = row[1]; 
      var id = row[2];
      var dateAdded = row[3];
      var lastTransaction = row[4];
      var totalPurchases = row[5];
      
      if (name && email && id) {
        var customer = {
          name: name, 
          email: email, 
          id: id,
          dateAdded: dateAdded,
          lastTransaction: lastTransaction,
          totalPurchases: totalPurchases
        };
        customersByName[name.toLowerCase()] = customer;
        customersByEmail[email.toLowerCase()] = customer;
        customersById[id.toString()] = customer;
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
 * @param {string} name - Customer name
 * @param {string} email - Customer email
 * @param {string} id - Customer ID number
 */
function updateCustomerDatabase(name, email, id) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var customersSheet = ss.getSheetByName('Customers');
  
  if (!customersSheet) {
    customersSheet = createCustomersSheet();
  }
  
  // Clean up name and email
  name = name.replace(/\s+/g, ' ').trim();
  email = email.trim().toLowerCase();
  id = id.toString().trim();
  
  // Check if customer exists
  var customers = getCustomerLookups();
  var existingCustomer = customers.byId[id] || customers.byEmail[email];
  
  if (!existingCustomer) {
    // Add new customer
    var newRow = [
      name,           // Customer Name
      email,          // Email
      id,             // ID Number
      new Date(),     // Date Added
      new Date(),     // Last Transaction
      1               // Total Purchases
    ];
    customersSheet.appendRow(newRow);
    Logger.log('Added new customer: ' + name + ' (' + email + ')');
  } else {
    // Update existing customer's last transaction and increment purchases
    var data = customersSheet.getRange(2, 1, customersSheet.getLastRow() - 1, 6).getValues();
    for (var i = 0; i < data.length; i++) {
      if (data[i][2].toString() === id || data[i][1].toLowerCase() === email) {
        // Update last transaction date
        customersSheet.getRange(i + 2, 5).setValue(new Date());
        
        // Increment total purchases
        var currentPurchases = data[i][5] || 0;
        customersSheet.getRange(i + 2, 6).setValue(currentPurchases + 1);
        
        // Update name and email in case they've changed
        customersSheet.getRange(i + 2, 1).setValue(name);
        customersSheet.getRange(i + 2, 2).setValue(email);
        
        Logger.log('Updated existing customer: ' + name + ' (' + email + ')');
        break;
      }
    }
  }
}

/**
 * Setup customer validation dropdowns in POS sheet
 */
function setupCustomerValidation() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var posSheet = ss.getSheetByName('POS');
  var customersSheet = ss.getSheetByName('Customers');
  
  if (!customersSheet) {
    customersSheet = createCustomersSheet();
  }
  
  if (customersSheet.getLastRow() > 1) {
    // Get customer data for dropdowns
    var customers = getCustomerLookups();
    var customerNames = Object.keys(customers.byName).map(function(key) {
      return customers.byName[key].name;
    });
    var customerEmails = Object.keys(customers.byEmail).map(function(key) {
      return customers.byEmail[key].email;
    });
    var customerIds = Object.keys(customers.byId);
    
    // Add "Add New Customer" option
    customerNames.unshift('--- Add New Customer ---');
    customerEmails.unshift('--- Add New Customer ---');
    customerIds.unshift('--- Add New Customer ---');
    
    // Set up data validation for customer name (B1)
    var nameValidation = SpreadsheetApp.newDataValidation()
      .requireValueInList(customerNames, true)
      .build();
    posSheet.getRange('B1').setDataValidation(nameValidation);
    
    // Set up data validation for customer email (B3) 
    var emailValidation = SpreadsheetApp.newDataValidation()
      .requireValueInList(customerEmails, true)
      .build();
    posSheet.getRange('B3').setDataValidation(emailValidation);
    
    // Set up data validation for customer ID (B2)
    var idValidation = SpreadsheetApp.newDataValidation()
      .requireValueInList(customerIds, true)
      .build();
    posSheet.getRange('B2').setDataValidation(idValidation);
  }
}

/**
 * Validate ID number format (Israeli ID or international format)
 * @param {string} id - The ID to validate
 * @return {boolean} True if valid
 */
function validateCustomerId(id) {
  if (!id) return false;
  
  id = id.toString().trim();
  
  // Israeli ID format (9 digits)
  if (/^\d{9}$/.test(id)) {
    return true;
  }
  
  // International ID format (allow alphanumeric, 6-20 characters)
  if (/^[A-Za-z0-9]{6,20}$/.test(id)) {
    return true;
  }
  
  // Legacy phone number format (for existing data)
  if (/^\+?[\d\-\(\)\s]{10,15}$/.test(id)) {
    return true;
  }
  
  return false;
}

/**
 * Validate email format
 * @param {string} email - The email to validate
 * @return {boolean} True if valid
 */
function validateCustomerEmail(email) {
  if (!email) return false;
  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email.trim());
}

/**
 * Check for duplicate customer by ID or email
 * @param {string} name - Customer name
 * @param {string} email - Customer email  
 * @param {string} id - Customer ID
 * @return {Object} Duplicate check result
 */
function checkDuplicateCustomer(name, email, id) {
  var customers = getCustomerLookups();
  
  var duplicateById = customers.byId[id.toString()];
  var duplicateByEmail = customers.byEmail[email.toLowerCase()];
  
  return {
    hasDuplicate: !!(duplicateById || duplicateByEmail),
    duplicateById: duplicateById,
    duplicateByEmail: duplicateByEmail,
    message: duplicateById ? 'Customer with this ID already exists' :
             duplicateByEmail ? 'Customer with this email already exists' : ''
  };
}

/**
 * Handle customer selection and auto-populate fields
 * This function is called by the onEdit trigger
 * @param {string} field - Which field was edited ('name', 'email', or 'id')
 * @param {string} value - The selected value
 */
function handleCustomerSelection(field, value) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var posSheet = ss.getSheetByName('POS');
  
  if (value === '--- Add New Customer ---') {
    // Clear existing values and prompt for new customer
    posSheet.getRange('B1').clearContent(); // Name
    posSheet.getRange('B2').clearContent(); // ID
    posSheet.getRange('B3').clearContent(); // Email
    
    SpreadsheetApp.getUi().alert('Please enter new customer information manually and process the invoice. The customer will be automatically added to the database.');
    return;
  }
  
  var customers = getCustomerLookups();
  var customer = null;
  
  // Find customer based on which field was selected
  switch (field) {
    case 'name':
      customer = customers.byName[value.toLowerCase()];
      break;
    case 'email':
      customer = customers.byEmail[value.toLowerCase()];
      break;
    case 'id':
      customer = customers.byId[value.toString()];
      break;
  }
  
  if (customer) {
    // Auto-populate all fields
    posSheet.getRange('B1').setValue(customer.name);    // Name
    posSheet.getRange('B2').setValue(customer.id);      // ID
    posSheet.getRange('B3').setValue(customer.email);   // Email
  }
}

/**
 * Create a menu for customer management functions
 */
function createCustomerManagementMenu() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Customer Management')
    .addItem('Setup Customer Dropdowns', 'setupCustomerValidation')
    .addItem('Refresh Customer Database', 'refreshCustomerDatabase')
    .addItem('View Customer Statistics', 'showCustomerStatistics')
    .addSeparator()
    .addItem('Import Legacy Phone Numbers', 'importLegacyPhoneNumbers')
    .addItem('Configure Shopify API', 'configureShopifyCredentials')
    .addSeparator()
    .addItem('Process Alias Items', 'processAliasItems')
    .addToUi();
}

/**
 * Refresh customer database and update dropdowns
 */
function refreshCustomerDatabase() {
  setupCustomerValidation();
  SpreadsheetApp.getUi().alert('Customer database refreshed and dropdowns updated.');
}

/**
 * Show customer database statistics
 */
function showCustomerStatistics() {
  var customers = getCustomerLookups();
  var totalCustomers = Object.keys(customers.byId).length;
  
  var message = 'Customer Database Statistics:\n\n';
  message += 'Total Customers: ' + totalCustomers + '\n';
  
  if (totalCustomers > 0) {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var customersSheet = ss.getSheetByName('Customers');
    var data = customersSheet.getRange(2, 1, customersSheet.getLastRow() - 1, 6).getValues();
    
    var totalPurchases = 0;
    var recentCustomers = 0;
    var oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    data.forEach(function(row) {
      totalPurchases += (row[5] || 0);
      if (row[4] && row[4] > oneWeekAgo) {
        recentCustomers++;
      }
    });
    
    message += 'Total Purchases: ' + totalPurchases + '\n';
    message += 'Customers with purchases in last 7 days: ' + recentCustomers;
  }
  
  SpreadsheetApp.getUi().alert(message);
}

/**
 * Import legacy phone numbers as customer IDs (placeholder function)
 */
function importLegacyPhoneNumbers() {
  SpreadsheetApp.getUi().alert('Legacy phone number import feature - to be implemented based on specific data migration needs.');
}

/**
 * Configure Shopify API credentials for archiving functionality
 * This should be run once to set up the API connection
 */
function configureShopifyCredentials() {
  var ui = SpreadsheetApp.getUi();
  
  var domainResponse = ui.prompt('Configure Shopify API', 'Enter your Shopify domain (without https://):\nExample: your-store.myshopify.com', ui.ButtonSet.OK_CANCEL);
  if (domainResponse.getSelectedButton() !== ui.Button.OK) {
    return;
  }
  
  var tokenResponse = ui.prompt('Configure Shopify API', 'Enter your Shopify Admin API Access Token:', ui.ButtonSet.OK_CANCEL);
  if (tokenResponse.getSelectedButton() !== ui.Button.OK) {
    return;
  }
  
  var domain = domainResponse.getResponseText().trim();
  var token = tokenResponse.getResponseText().trim();
  
  if (!domain || !token) {
    ui.alert('Both domain and access token are required.');
    return;
  }
  
  // Store credentials securely
  PropertiesService.getScriptProperties().setProperties({
    'SHOPIFY_DOMAIN': domain,
    'SHOPIFY_ACCESS_TOKEN': token
  });
  
  ui.alert('Shopify API credentials configured successfully.\nDomain: ' + domain + '\nThe archiveInShopify() function will now work with real API calls.');
}

// ===============================================================
//
//                        HELPER FUNCTIONS
//
// ===============================================================

/**
 * Creates efficient lookup maps from the 'MetaFields' and 'Collections' sheets.
 * This is the core of the new logic. It avoids slow, repetitive lookups.
 * @return {object} An object containing separate maps for metafields and collections.
 */
function getMetafieldLookups() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var metafieldNameToMeta = {}; // For converting metafield friendly names to IDs/Types
  var metafieldIdToName = {};   // For converting metafield IDs back to friendly names
  var collectionNameToMeta = {}; // For converting collection names to IDs/Types
  var collectionIdToName = {};   // For converting collection IDs back to friendly names

  // --- Process MetaFields Sheet ---
  var metafieldsSheet = ss.getSheetByName('MetaFields'); 
  if (metafieldsSheet && metafieldsSheet.getLastRow() > 1) {
    var metafieldsData = metafieldsSheet.getRange(2, 1, metafieldsSheet.getLastRow() - 1, 3).getValues();
    metafieldsData.forEach(function(row) {
      var name = row[0];
      var id = row[1];
      var type = row[2];
      if (name && id) {
        metafieldNameToMeta[name] = { id: id, type: type };
        metafieldIdToName[id] = name;
      }
    });
  }

  // --- Process Collections Sheet ---
  var collectionsSheet = ss.getSheetByName('Collections'); 
  if (collectionsSheet && collectionsSheet.getLastRow() > 1) {
    // Assumes Collections sheet has Title in col 1 and Id in col 2
    var collectionsData = collectionsSheet.getRange(2, 1, collectionsSheet.getLastRow() - 1, 2).getValues();
    collectionsData.forEach(function(row) {
      var name = row[0]; // Title
      var id = row[1];   // Id
      if (name && id) {
        // We know these are collections, so we can hardcode the type.
        collectionNameToMeta[name] = { id: id, type: 'shopify--collection' };
        collectionIdToName[id] = name;
      }
    });
  }

  return { 
    metafieldNameToMeta: metafieldNameToMeta, 
    metafieldIdToName: metafieldIdToName,
    collectionNameToMeta: collectionNameToMeta,
    collectionIdToName: collectionIdToName
  };
}


/**
 * Generates a unique Stock Keeping Unit (SKU).
 * @param {number} length - The desired length of the SKU.
 * @return {string} The generated SKU.
 */
function generateSKU(length) {
  var sku = '';
  var pool = '0123456789';
  for (var i = 0; i < length; i++) {
    sku += pool.charAt(Math.floor(Math.random() * pool.length));
  }
  return sku;
}

/**
 * Generates a highly unique item ID.
 * @return {string} The generated Item ID.
 */
function generateItemId() {
  var timestamp = new Date().getTime();
  var randomString = Math.random().toString(36).substring(2, 7);
  counter = (counter + 1) % 1000;
  var itemId = `${timestamp}${randomString}${counter.toString().padStart(3, '0')}`;
  return itemId;
}

/**
 * Generates a unique transaction ID.
 * @return {string} The generated Transaction ID.
 */
function generateTransactionId() {
  var timestamp = new Date().getTime();
  var randomString = Math.random().toString(36).substring(2, 7);
  return timestamp + randomString;
}

/**
 * Finds the first row in a sheet where the customer name column is empty.
 * @param {Sheet} sheet - The sheet to search in.
 * @return {number} The row number of the first empty row.
 */
function findFirstEmptyNameRow(sheet) {
    var lastRow = sheet.getLastRow();
    if (lastRow === 0) return 1; // Handle empty sheet
    var nameColumnData = sheet.getRange(1, COL_INV_CUSTOMER_NAME, lastRow).getValues();
    for (var i = 0; i < nameColumnData.length; i++) {
        if (!nameColumnData[i][0]) {
            return i + 1;
        }
    }
    return lastRow + 1;
}

/**
 * Creates the Bulk Listings sheet with the same column structure as Inventory sheet
 */
function createBulkListingsSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var bulkSheet = ss.getSheetByName('Bulk Listings');
  
  if (!bulkSheet) {
    bulkSheet = ss.insertSheet('Bulk Listings');
    
    // Set up headers matching the NEW Inventory sheet structure (Phase 1)
    var headers = [
      'Brand', 'Item Type', 'Item Description', 'Item Notes',
      'Customer Name', 'Customer Email', 'Customer ID', 'Date',
      'Size', 'Packaging', 'Condition', 'Shoes', 'Payment Method', 'Cost', 'List Price',
      'Color Label', 'Color ID', 'Collections ID', 'Bulk Listing', 'Alias',
      'SKU', 'Transaction ID', 'Item ID', 'Uploaded', 'Print',
      'Size ID', 'Size Type', 'Packaging ID', 'Packaging Type', 'Condition ID', 'Condition Type'
    ];
    
    bulkSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  
  return bulkSheet;
}

/**
 * Creates the Archive sheet with the same column structure as Inventory sheet plus archive metadata
 */
function createArchiveSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var archiveSheet = ss.getSheetByName('Archived Items');
  
  if (!archiveSheet) {
    archiveSheet = ss.insertSheet('Archived Items');
    
    // Set up headers matching the Inventory sheet structure plus archive metadata
    var headers = [
      'Brand', 'Item Type', 'Item Description', 'Item Notes',
      'Customer Name', 'Customer Email', 'Customer ID', 'Date',
      'Size', 'Packaging', 'Condition', 'Shoes', 'Payment Method', 'Cost', 'List Price',
      'Color Label', 'Color ID', 'Collections ID', 'Bulk Listing', 'Alias',
      'SKU', 'Transaction ID', 'Item ID', 'Uploaded', 'Print',
      'Size ID', 'Size Type', 'Packaging ID', 'Packaging Type', 'Condition ID', 'Condition Type',
      'Archive Date', 'Archive Reason'  // Additional archive metadata
    ];
    
    archiveSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  
  return archiveSheet;
}

/**
 * Process items marked as alias - archive in Shopify and move to Archive sheet
 * Enhanced with batch processing capabilities
 */
function processAliasItems() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var inventorySheet = ss.getSheetByName('Inventory');
  var archiveSheet = ss.getSheetByName('Archived Items');
  
  if (!archiveSheet) {
    archiveSheet = createArchiveSheet();
  }
  
  if (inventorySheet.getLastRow() < 2) {
    SpreadsheetApp.getUi().alert('No items found in inventory sheet.');
    return;
  }
  
  var data = inventorySheet.getDataRange().getValues();
  var aliasItems = [];
  var totalAliasItems = 0;
  
  // First pass: identify all alias items
  for (var i = 1; i < data.length; i++) {
    if (data[i][COL_INV_ALIAS - 1] === true) {
      aliasItems.push({
        rowData: data[i],
        rowIndex: i + 1, // +1 because sheet rows are 1-indexed
        sku: data[i][COL_INV_SKU - 1]
      });
      totalAliasItems++;
    }
  }
  
  if (totalAliasItems === 0) {
    SpreadsheetApp.getUi().alert('No items marked for archiving (Alias checkbox not checked).');
    return;
  }
  
  // Confirm batch processing with user
  var confirmMessage = 'Found ' + totalAliasItems + ' items marked for archiving.\n\n';
  confirmMessage += 'This will:\n';
  confirmMessage += '1. Archive each item in Shopify (if configured)\n';
  confirmMessage += '2. Move items to Archive sheet\n';
  confirmMessage += '3. Remove items from Inventory sheet\n\n';
  confirmMessage += 'Continue with batch processing?';
  
  var response = SpreadsheetApp.getUi().alert('Batch Archive Process', confirmMessage, SpreadsheetApp.getUi().ButtonSet.YES_NO);
  if (response !== SpreadsheetApp.getUi().Button.YES) {
    return;
  }
  
  // Process items in batches
  var BATCH_SIZE = 10; // Process 10 items at a time
  var processedCount = 0;
  var successCount = 0;
  var errorCount = 0;
  var rowsToArchive = [];
  var archiveRows = [];
  
  for (var batchStart = 0; batchStart < aliasItems.length; batchStart += BATCH_SIZE) {
    var batchEnd = Math.min(batchStart + BATCH_SIZE, aliasItems.length);
    var currentBatch = aliasItems.slice(batchStart, batchEnd);
    
    // Process current batch
    for (var i = 0; i < currentBatch.length; i++) {
      var item = currentBatch[i];
      processedCount++;
      
      try {
        // Archive in Shopify via API (if SKU exists)
        if (item.sku) {
          try {
            archiveInShopify(item.sku);
            Logger.log('Successfully archived SKU in Shopify: ' + item.sku + ' (' + processedCount + '/' + totalAliasItems + ')');
          } catch (shopifyError) {
            Logger.log('Error archiving SKU in Shopify: ' + item.sku + ' - ' + shopifyError.toString());
            errorCount++;
            // Continue with local archiving even if Shopify fails
          }
        }
        
        // Prepare row for archive sheet (add archive timestamp and reason)
        var archiveRow = item.rowData.slice(); // Copy the row
        archiveRow.push(new Date()); // Archive date
        archiveRow.push('Batch processed via processAliasItems() - Item ' + processedCount + ' of ' + totalAliasItems); // Archive reason
        
        archiveRows.push(archiveRow);
        rowsToArchive.push(item.rowIndex);
        successCount++;
        
      } catch (error) {
        Logger.log('Error processing alias item in row ' + item.rowIndex + ': ' + error.toString());
        errorCount++;
      }
    }
    
    // Show progress for larger batches
    if (totalAliasItems > 20) {
      Logger.log('Processed ' + processedCount + ' of ' + totalAliasItems + ' alias items (' + Math.round((processedCount/totalAliasItems) * 100) + '%)');
    }
    
    // Small delay between batches to avoid rate limiting
    if (batchEnd < aliasItems.length) {
      Utilities.sleep(500); // 0.5 second delay
    }
  }
  
  // Batch add to archive sheet
  if (archiveRows.length > 0) {
    var firstEmptyRow = archiveSheet.getLastRow() + 1;
    archiveSheet.getRange(firstEmptyRow, 1, archiveRows.length, archiveRows[0].length).setValues(archiveRows);
  }
  
  // Remove archived rows from inventory (in reverse order to maintain row indices)
  rowsToArchive.sort(function(a, b) { return b - a; }); // Sort descending
  for (var j = 0; j < rowsToArchive.length; j++) {
    inventorySheet.deleteRow(rowsToArchive[j]);
  }
  
  // Final status message
  var statusMessage = 'Batch archive process completed:\n\n';
  statusMessage += 'Successfully processed: ' + successCount + ' items\n';
  if (errorCount > 0) {
    statusMessage += 'Errors encountered: ' + errorCount + ' items\n';
  }
  statusMessage += 'Items moved to Archive sheet: ' + successCount + '\n';
  statusMessage += 'Items removed from Inventory sheet: ' + successCount;
  
  SpreadsheetApp.getUi().alert('Archive Complete', statusMessage, SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Archive a product in Shopify by SKU (set status to 'archived')
 * @param {string} sku - The SKU of the product to archive
 */
function archiveInShopify(sku) {
  try {
    // Get Shopify API credentials from Script Properties
    var shopifyDomain = PropertiesService.getScriptProperties().getProperty('SHOPIFY_DOMAIN');
    var accessToken = PropertiesService.getScriptProperties().getProperty('SHOPIFY_ACCESS_TOKEN');
    
    if (!shopifyDomain || !accessToken) {
      Logger.log('SHOPIFY ARCHIVE: API credentials not configured for SKU: ' + sku + '. Use "Configure Shopify API" menu option first.');
      return true; // Don't throw error, just log and continue
    }
    
    // Search for product by SKU - need to search variants since SKU is on variant level
    var searchUrl = 'https://' + shopifyDomain + '/admin/api/2023-10/products.json?limit=250';
    var searchResponse = UrlFetchApp.fetch(searchUrl, {
      'method': 'GET',
      'headers': {
        'X-Shopify-Access-Token': accessToken,
        'Content-Type': 'application/json'
      },
      'muteHttpExceptions': true
    });
    
    if (searchResponse.getResponseCode() !== 200) {
      throw new Error('Failed to search products: ' + searchResponse.getContentText());
    }
    
    var products = JSON.parse(searchResponse.getContentText()).products;
    var targetProductId = null;
    
    // Search through all products and their variants to find matching SKU
    if (products) {
      for (var i = 0; i < products.length; i++) {
        var product = products[i];
        if (product.variants) {
          for (var j = 0; j < product.variants.length; j++) {
            if (product.variants[j].sku === sku) {
              targetProductId = product.id;
              break;
            }
          }
        }
        if (targetProductId) break;
      }
    }
    
    if (targetProductId) {
      // Archive the product
      var archiveUrl = 'https://' + shopifyDomain + '/admin/api/2023-10/products/' + targetProductId + '.json';
      var archivePayload = JSON.stringify({
        product: {
          id: targetProductId,
          status: 'archived'
        }
      });
      
      var archiveResponse = UrlFetchApp.fetch(archiveUrl, {
        'method': 'PUT',
        'headers': {
          'X-Shopify-Access-Token': accessToken,
          'Content-Type': 'application/json'
        },
        'payload': archivePayload,
        'muteHttpExceptions': true
      });
      
      if (archiveResponse.getResponseCode() !== 200) {
        throw new Error('Failed to archive product: ' + archiveResponse.getContentText());
      }
      
      Logger.log('Successfully archived product with SKU: ' + sku + ' (Product ID: ' + targetProductId + ')');
    } else {
      Logger.log('No product found with SKU: ' + sku + ' in Shopify store');
    }
    
    return true;
    
  } catch (error) {
    Logger.log('Error in archiveInShopify for SKU ' + sku + ': ' + error.toString());
    throw error;
  }
}

// ===============================================================
//
//                        TRIGGER FUNCTIONS
//
// ===============================================================

/**
 * onEdit trigger to handle customer dropdown selections and auto-population
 * @param {Event} e - The edit event
 */
function onEdit(e) {
  var range = e.range;
  var sheet = range.getSheet();
  
  // Only process edits on POS sheet in customer fields
  if (sheet.getName() !== 'POS') return;
  
  var row = range.getRow();
  var col = range.getColumn();
  var value = range.getValue();
  
  // Handle customer field edits (B1 = Name, B2 = ID, B3 = Email)
  if (row === 1 && col === 2) {
    // Customer Name selected (B1)
    handleCustomerSelection('name', value);
  } else if (row === 2 && col === 2) {
    // Customer ID selected (B2)
    handleCustomerSelection('id', value);
  } else if (row === 3 && col === 2) {
    // Customer Email selected (B3)
    handleCustomerSelection('email', value);
  }
}

/**
 * onOpen trigger to create custom menu
 */
function onOpen() {
  createCustomerManagementMenu();
}

// ===============================================================
//
//                      CORE SCRIPT FUNCTIONS
//
// ===============================================================

/**
 * Processes the invoice from the POS sheet, converts friendly names to metafield IDs,
 * adds them to the Inventory sheet, and triggers the label printing webhook.
 * MODIFIED: Added simple duplicate prevention using Script Properties
 */
function processInvoice3() {
  // SIMPLE DUPLICATE PREVENTION - START
  var scriptProperties = PropertiesService.getScriptProperties();
  var isProcessing = scriptProperties.getProperty('PROCESSING_INVOICE');
  
  if (isProcessing === 'true') {
    SpreadsheetApp.getUi().alert('Please wait... The previous invoice is still being processed.');
    return;
  }
  
  // Set the flag to prevent double-clicks
  scriptProperties.setProperty('PROCESSING_INVOICE', 'true');
  // SIMPLE DUPLICATE PREVENTION - END
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var invoiceSheet = ss.getSheetByName('POS'); 
    var inventorySheet = ss.getSheetByName('Inventory');

    // --- Get Metafield Lookups ---
    var lookups = getMetafieldLookups();
    var metafieldNameToMeta = lookups.metafieldNameToMeta;
    var collectionNameToMeta = lookups.collectionNameToMeta;

    // --- Get Customer and Transaction Data ---
    var customerName = invoiceSheet.getRange("B1").getValue().replace(/\s+/g, ' ').trim();
    var customerId = invoiceSheet.getRange("B2").getValue(); // CHANGED from customerPhone
    var customerEmail = invoiceSheet.getRange("B3").getValue();
    var timestamp = invoiceSheet.getRange("B4").getValue();
    var paymentMethod = invoiceSheet.getRange(CEL_PAYMENT_METHOD).getValue();
    var transactionId = generateTransactionId();

    // --- Customer Validations (Phase 2 Integration) ---
    if (!validateCustomerEmail(customerEmail)) {
      SpreadsheetApp.getUi().alert('Please enter a valid email address.');
      scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
      return;
    }
    
    if (!validateCustomerId(customerId)) {
      SpreadsheetApp.getUi().alert('Please enter a valid ID number (9 digits for Israeli ID, 6-20 alphanumeric for international ID).');
      scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
      return;
    }
    
    if (!customerName || !customerEmail || !customerId || !timestamp || !paymentMethod) {
      SpreadsheetApp.getUi().alert('Please fill in all required fields before processing.');
      scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
      return;
    }
    
    // Check for duplicate customers (optional warning)
    var duplicateCheck = checkDuplicateCustomer(customerName, customerEmail, customerId);
    if (duplicateCheck.hasDuplicate) {
      Logger.log('Customer already exists in database: ' + duplicateCheck.message);
      // Note: Not blocking processing since this could be a returning customer
    }
    
    var newRowsForInventory = [];
    var newRowsForBulkListings = [];
    var itemsForWebhook = [];

    // --- Loop through POS sheet rows ---
    for (var i = 7; i <= 30; i++) {
      // Get data from POS sheet (NEW STRUCTURE - Phase 1)
      var brand = invoiceSheet.getRange(i, 2).getValue();        // Column B - NEW Brand field
      var itemType = invoiceSheet.getRange(i, 3).getValue();     // Column C - NEW Item Type field  
      var itemDescription = invoiceSheet.getRange(i, 4).getValue(); // Column D - NEW Item Description field
      var itemNotes = invoiceSheet.getRange(i, 5).getValue();    // Column E - NEW Item Notes field
      var sizeName = invoiceSheet.getRange(i, 6).getValue();     // Column F - Size (moved)
      var packaging = invoiceSheet.getRange(i, 7).getValue();    // Column G - Packaging (moved)
      var condition = invoiceSheet.getRange(i, 8).getValue();    // Column H - Condition (moved)
      var shoes = invoiceSheet.getRange(i, 9).isChecked();       // Column I - Shoes (moved)
      var cost = invoiceSheet.getRange(i, 10).getValue();        // Column J - Cost (moved)
      var listPrice = invoiceSheet.getRange(i, 11).getValue();   // Column K - List Price (moved)
      var colorName = invoiceSheet.getRange(i, 12).getValue();   // Column L - Color (moved, optional)
      var collectionsName = invoiceSheet.getRange(i, 13).getValue(); // Column M - Collections (moved)
      var bulkListing = invoiceSheet.getRange(i, 14).isChecked(); // Column N - Bulk Listing (moved)
      var aliasFlag = invoiceSheet.getRange(i, 15).isChecked(); // Column O - Alias flag (NEW)
      
      // REMOVED FIELDS (Phase 1.4):
      // - fabricName (Column J) - REMOVED
      // - ageGroupName (Column K) - REMOVED  
      // - necklineName (Column L) - REMOVED
      // - targetGenderName (Column M) - REMOVED

      // Check if row has data (updated validation for new structure)
      if (brand || itemType || itemDescription || sizeName || cost || listPrice) {
        if (!(brand && itemType && itemDescription && sizeName && packaging && condition && cost && listPrice)) {
          SpreadsheetApp.getUi().alert('Please fill all required fields for the item in row ' + i + '\nRequired: Brand, Item Type, Item Description, Size, Packaging, Condition, Cost, List Price');
          scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
          return;
        }

        // --- Convert Names to Metafield Data (Phase 1 - Updated Structure) ---
        // Keep Size as variant + metafield (unchanged)
        var sizeMeta = metafieldNameToMeta[sizeName] || {id: '', type: ''};
        
        // NEW: Implement Packaging as variant + metafield (like Size)
        var packagingMeta = metafieldNameToMeta[packaging] || {id: '', type: ''};
        
        // NEW: Implement Condition as variant + metafield (like Size) 
        var conditionMeta = metafieldNameToMeta[condition] || {id: '', type: ''};
        
        // Keep Color as optional metafield (only if specified)
        var colorMeta = metafieldNameToMeta[colorName] || {id: '', type: ''};
        
        // REMOVED FIELDS (Phase 1.4):
        // - fabricMeta - REMOVED
        // - ageGroupMeta - REMOVED
        // - necklineMeta - REMOVED  
        // - targetGenderMeta - REMOVED
        
        // --- Handle Collections from comma-separated dropdown values ---
        var collectionsId = '';
        var collectionsType = 'shopify--collection';
        
        if (collectionsName) {
          // Split comma-separated collection names and convert to IDs
          var selectedCollections = collectionsName.split(',').map(function(name) {
            return name.trim();
          }).filter(function(name) {
            return name !== '';
          });
          
          var collectionIds = [];
          selectedCollections.forEach(function(name) {
            var meta = collectionNameToMeta[name];
            if (meta && meta.id) {
              collectionIds.push(meta.id);
            }
          });
          
          collectionsId = collectionIds.join(',');
        }
        
        var collectionsMeta = {id: collectionsId, type: collectionsType};
        
        var sku = generateSKU(12);

        // --- Prepare row for Inventory Sheet (NEW STRUCTURE - Phase 1) ---
        var newInvRow = [
          // New column order (Phase 1)
          brand,                    // COL_INV_BRAND = 1
          itemType,                 // COL_INV_ITEM_TYPE = 2  
          itemDescription,          // COL_INV_ITEM_DESC = 3
          itemNotes,                // COL_INV_ITEM_NOTES = 4
          customerName,             // COL_INV_CUSTOMER_NAME = 5
          customerEmail,            // COL_INV_CUSTOMER_EMAIL = 6
          customerId,               // COL_INV_CUSTOMER_ID = 7 (renamed from phone)
          new Date(),               // COL_INV_DATE = 8
          sizeName,                 // COL_INV_SIZE = 9
          packaging,                // COL_INV_PACKAGING = 10
          condition,                // COL_INV_CONDITION = 11
          shoes,                    // COL_INV_SHOES = 12
          paymentMethod,            // COL_INV_PAYMENT_METHOD = 13
          cost,                     // COL_INV_COST = 14
          listPrice,                // COL_INV_LIST_PRICE = 15
          colorName,                // COL_INV_COLOR_LABEL = 16 (optional)
          colorMeta.id,             // COL_INV_COLOR_ID = 17 (optional)
          collectionsMeta.id,       // COL_INV_COLLECTIONS_ID = 18
          bulkListing,              // COL_INV_BULK_LISTING = 19
          aliasFlag,                // COL_INV_ALIAS = 20 (from POS input)
          sku,                      // COL_INV_SKU = 21
          transactionId,            // COL_INV_TRANSACTION_ID = 22
          generateItemId(),         // COL_INV_ITEM_ID = 23
          "no",                     // COL_INV_UPLOADED = 24
          "",                       // COL_INV_PRINT = 25
          sizeMeta.id,              // COL_INV_SIZE_ID = 26
          sizeMeta.type,            // COL_INV_SIZE_TYPE = 27
          packagingMeta.id,         // COL_INV_PACKAGING_ID = 28 (NEW)
          packagingMeta.type,       // COL_INV_PACKAGING_TYPE = 29 (NEW)
          conditionMeta.id,         // COL_INV_CONDITION_ID = 30 (NEW)
          conditionMeta.type        // COL_INV_CONDITION_TYPE = 31 (NEW)
        ];
        newRowsForInventory.push(newInvRow);
        
        // --- If bulk listing is checked, also add to bulk listings ---
        if (bulkListing) {
          newRowsForBulkListings.push(newInvRow);
        }
        
        // --- Prepare item for Webhook (NEW STRUCTURE - Phase 1) ---
        var webhookCollectionName = collectionsName || '';
        
        // Generate title combining brand + item type + item description
        var title = '';
        if (brand) title += brand;
        if (itemType) title += (title ? ' ' + itemType : itemType);
        if (itemDescription) title += (title ? ' ' + itemDescription : itemDescription);
        
        // Fallback to just itemDescription if combination is empty
        if (!title) title = itemDescription || 'Item';
        
        var webhookItem = {
          "name": title,                // Combined title: brand + item type + item description
          "brand": brand,               // NEW - Brand field
          "item_type": itemType,        // NEW - Item Type field  
          "item_desc": itemDescription, // NEW - Item Description field
          "item_notes": itemNotes,      // NEW - Item Notes field
          "size": sizeName, 
          "price": `${listPrice}`,
          "barcode": sku, 
          "condition": condition, 
          "packaging": packaging,
          "color": colorName,           // Optional - keep if specified
          "collection": webhookCollectionName
          // REMOVED FIELDS (Phase 1.4):
          // - "fabric": fabricName - REMOVED
          // - "age_group": ageGroupName - REMOVED
          // - "neckline": necklineName - REMOVED
          // - "target_gender": targetGenderName - REMOVED
        };
        itemsForWebhook.push(webhookItem);

        if (shoes) {
          itemsForWebhook.push(webhookItem); // Push again for second label
        }
      }
    }
    
    // --- Send Webhook and Add to Inventory ---
    if (itemsForWebhook.length > 0) {
      // Send to printer
      var url = 'https://printerapi-production.up.railway.app/create_labels';
      var payload = JSON.stringify(itemsForWebhook);
      var options = {
        'method': 'post',
        'headers': { 'Content-Type': 'application/json' },
        'payload': payload,
        'muteHttpExceptions': true
      };
      var response = UrlFetchApp.fetch(url, options);
      
      // Create and open PDF file
      var fileBlob = response.getBlob().setName("labels.pdf");
      var file = DriveApp.createFile(fileBlob);
      var fileUrl = file.getUrl();
      var htmlOutput = HtmlService.createTemplateFromFile('openTab.html');
      htmlOutput.url = fileUrl;
      SpreadsheetApp.getUi().showModalDialog(htmlOutput.evaluate().setWidth(10).setHeight(10), 'Opening Labels...');

      // Add rows to inventory
      var firstEmptyRow = findFirstEmptyNameRow(inventorySheet);
      inventorySheet.getRange(firstEmptyRow, 1, newRowsForInventory.length, newRowsForInventory[0].length).setValues(newRowsForInventory);
      
      // Add rows to bulk listings if any items are marked for bulk listing
      if (newRowsForBulkListings.length > 0) {
        var bulkSheet = createBulkListingsSheet();
        var firstEmptyBulkRow = findFirstEmptyNameRow(bulkSheet);
        bulkSheet.getRange(firstEmptyBulkRow, 1, newRowsForBulkListings.length, newRowsForBulkListings[0].length).setValues(newRowsForBulkListings);
      }
      
      // --- Update Customer Database (Phase 2 Integration) ---
      try {
        updateCustomerDatabase(customerName, customerEmail, customerId);
        Logger.log('Customer database updated for: ' + customerName);
      } catch (customerError) {
        Logger.log('Error updating customer database: ' + customerError.toString());
        // Don't fail the entire process if customer update fails
      }
    
      // Clear POS sheet for next transaction (NEW STRUCTURE - Phase 1)
      invoiceSheet.getRange('B7:O40').clearContent(); // Clear B to O (including alias flag column)
      invoiceSheet.getRange('B1:B4').clearContent();
      invoiceSheet.getRange(CEL_PAYMENT_METHOD).clearContent();
    }
    
  } catch (error) {
    // If any error occurs, show it to the user
    SpreadsheetApp.getUi().alert('Error: ' + error.toString());
  } finally {
    // ALWAYS clear the flag, even if there was an error
    scriptProperties.deleteProperty('PROCESSING_INVOICE');
  }
}

/**
 * Helper function to manually clear the processing flag if it gets stuck
 * You can run this from the Script Editor if needed
 */
function clearProcessingFlag() {
  PropertiesService.getScriptProperties().deleteProperty('PROCESSING_INVOICE');
  SpreadsheetApp.getUi().alert('Processing flag cleared. You can now process invoices again.');
}

/**
 * Reads checked items from the Inventory sheet, performs a reverse lookup for metafield names,
 * and sends the data to the printer API to print labels on demand.
 */
function printOnDemand() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var inventorySheet = ss.getSheetByName('Inventory');
  
  if (inventorySheet.getLastRow() < 2) {
    Logger.log('Inventory sheet is empty.');
    return;
  }

  // --- Get Metafield Lookups for reverse mapping ---
  var lookups = getMetafieldLookups();
  var metafieldIdToName = lookups.metafieldIdToName;
  var collectionIdToName = lookups.collectionIdToName;

  var dataRange = inventorySheet.getRange(2, 1, inventorySheet.getLastRow() - 1, COL_INV_PRINT).getValues();

  var itemsForWebhook = [];
  var rowsToUncheck = [];

  dataRange.forEach(function(row, rowIndex) {
    var shouldPrint = row[COL_INV_PRINT - 1]; // Checkbox in the 'print' column
    
    if (shouldPrint === true) {
      // --- Get data for webhook payload (NEW STRUCTURE - Phase 1) ---
      var brand = row[COL_INV_BRAND - 1] || '';               // NEW
      var itemType = row[COL_INV_ITEM_TYPE - 1] || '';        // NEW
      var itemDescription = row[COL_INV_ITEM_DESC - 1] || ''; // NEW
      var itemNotes = row[COL_INV_ITEM_NOTES - 1] || '';      // NEW
      var sizeName = row[COL_INV_SIZE - 1] || '';             // Direct read from inventory
      var colorName = row[COL_INV_COLOR_LABEL - 1] || '';     // Direct read from inventory (optional)
      
      // Handle collections - convert comma-separated IDs back to names
      var collectionsId = row[COL_INV_COLLECTIONS_ID - 1] || '';
      var collectionsName = '';
      
      if (collectionsId) {
        var collectionIds = collectionsId.split(',');
        var collectionNames = [];
        collectionIds.forEach(function(id) {
          var name = collectionIdToName[id.trim()];
          if (name) {
            collectionNames.push(name);
          }
        });
        collectionsName = collectionNames.join(',');
      }

      // Generate title combining brand + item type + item description
      var title = '';
      if (brand) title += brand;
      if (itemType) title += (title ? ' ' + itemType : itemType);
      if (itemDescription) title += (title ? ' ' + itemDescription : itemDescription);
      
      // Fallback to just itemDescription if combination is empty
      if (!title) title = itemDescription || 'Item';

      var item = {
        "name": title,                                        // Combined title: brand + item type + item description
        "brand": brand,                                       // NEW - Brand field
        "item_type": itemType,                                // NEW - Item Type field
        "item_desc": itemDescription,                         // NEW - Item Description field
        "item_notes": itemNotes,                              // NEW - Item Notes field
        "price": `${row[COL_INV_LIST_PRICE - 1]}`,
        "barcode": `${row[COL_INV_SKU - 1]}`,
        "condition": `${row[COL_INV_CONDITION - 1]}`,
        "packaging": `${row[COL_INV_PACKAGING - 1]}`,
        "size": sizeName,
        "color": colorName,                                   // Optional - keep if specified
        "collection": collectionsName
        // REMOVED FIELDS (Phase 1.4):
        // - "fabric": fabricName - REMOVED
        // - "age_group": ageGroupName - REMOVED
        // - "neckline": necklineName - REMOVED
        // - "target_gender": targetGenderName - REMOVED
      };

      itemsForWebhook.push(item);
      
      // If 'shoes' is checked, add the item again for a second label
      if (row[COL_INV_SHOES - 1] === true) {
        itemsForWebhook.push(item);
      }

      rowsToUncheck.push(inventorySheet.getRange(rowIndex + 2, COL_INV_PRINT));
    }
  });

  if (itemsForWebhook.length > 0) {
    // Uncheck all the boxes that were processed
    rowsToUncheck.forEach(function(range) {
      range.uncheck();
    });

    // Send data to printer
    var url = 'https://printerapi-production.up.railway.app/create_labels';
    var payload = JSON.stringify(itemsForWebhook);
    var response = UrlFetchApp.fetch(url, {
      'method': 'post',
      'headers': { 'Content-Type': 'application/json' },
      'payload': payload
    });

    // Create and open PDF file
    var fileBlob = response.getBlob().setName("on-demand-labels.pdf");
    var file = DriveApp.createFile(fileBlob);
    var fileUrl = file.getUrl();
    var htmlOutput = HtmlService.createTemplateFromFile('openTab.html');
    htmlOutput.url = fileUrl;
    SpreadsheetApp.getUi().showModalDialog(htmlOutput.evaluate().setWidth(10).setHeight(10), 'Opening Labels...');
  } else {
    SpreadsheetApp.getUi().alert('No items were checked for printing.');
  }
}
