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
var COL_INV_CUSTOMER_NAME = 1;
var COL_INV_CUSTOMER_EMAIL = 2;
var COL_INV_CUSTOMER_PHONE = 3;
var COL_INV_DATE = 4;
var COL_INV_TITLE = 5;
var COL_INV_SIZE = 6; // Friendly Name for Size
var COL_INV_PACKAGING = 7;
var COL_INV_CONDITION = 8;
var COL_INV_SHOES = 9;
var COL_INV_PAYMENT_METHOD = 10;
var COL_INV_COST = 11;
var COL_INV_LIST_PRICE = 12;
var COL_INV_SIZE_LABEL = 13;

// --- Metafield ID and Type columns ---
var COL_INV_SIZE_ID = 14;
var COL_INV_SIZE_TYPE = 15;
var COL_INV_COLOR_LABEL = 16;
var COL_INV_COLOR_ID = 17;
var COL_INV_COLOR_TYPE = 18;
var COL_INV_FABRIC_ID = 19;
var COL_INV_FABRIC_TYPE = 20;
var COL_INV_AGE_GROUP_ID = 21;
var COL_INV_AGE_GROUP_TYPE = 22;
var COL_INV_NECKLINE_ID = 23;
var COL_INV_NECKLINE_TYPE = 24;
var COL_INV_TARGET_GENDER_ID = 25;
var COL_INV_TARGET_GENDER_TYPE = 26;
var COL_INV_COLLECTIONS_ID = 27;
var COL_INV_COLLECTIONS_TYPE = 28;

// --- Bulk Listing column ---
var COL_INV_BULK_LISTING = 29;

// --- System and Tracking columns ---
var COL_INV_SKU = 30;
var COL_INV_TRANSACTION_ID = 31;
var COL_INV_ITEM_ID = 32;
var COL_INV_UPLOADED = 33;
var COL_INV_PRINT = 34;


// This should point to a cell in your POS sheet that has the payment method dropdown
var CEL_PAYMENT_METHOD = "P22";

// Global counter for unique IDs - using var instead of let to avoid redeclaration issues
var counter = 0;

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
    
    // Set up headers matching the Inventory sheet structure
    var headers = [
      'Customer Name', 'Customer Email', 'Customer Phone', 'Date',
      'Title', 'Size', 'Packaging', 'Condition', 'Shoes', 'Payment Method', 'Cost', 'List Price', 'Size Label',
      'Size ID', 'Size Type', 'Color Label', 'Color ID', 'Color Type',
      'Fabric ID', 'Fabric Type', 'Age Group ID', 'Age Group Type',
      'Neckline ID', 'Neckline Type', 'Target Gender ID', 'Target Gender Type',
      'Collections ID', 'Collections Type', 'Bulk Listing',
      'SKU', 'Transaction ID', 'Item ID', 'Uploaded', 'Print'
    ];
    
    bulkSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  
  return bulkSheet;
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
    var customerPhone = invoiceSheet.getRange("B2").getValue();
    var customerEmail = invoiceSheet.getRange("B3").getValue();
    var timestamp = invoiceSheet.getRange("B4").getValue();
    var paymentMethod = invoiceSheet.getRange(CEL_PAYMENT_METHOD).getValue();
    var transactionId = generateTransactionId();

    // --- Validations ---
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(customerEmail)) {
      SpreadsheetApp.getUi().alert('Please enter a valid email address.');
      scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
      return;
    }
    if (!customerName || !customerEmail || !timestamp || !paymentMethod) {
      SpreadsheetApp.getUi().alert('Please fill in all required fields before processing.');
      scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
      return;
    }
    
    var newRowsForInventory = [];
    var newRowsForBulkListings = [];
    var itemsForWebhook = [];

    // --- Loop through POS sheet rows ---
    for (var i = 7; i <= 30; i++) {
      // Get friendly names from POS sheet
      var title = invoiceSheet.getRange(i, 2).getValue();       // Column B
      var sizeName = invoiceSheet.getRange(i, 3).getValue();    // Column C
      var packaging = invoiceSheet.getRange(i, 4).getValue();   // Column D
      var condition = invoiceSheet.getRange(i, 5).getValue();   // Column E
      var shoes = invoiceSheet.getRange(i, 6).isChecked();      // Column F
      var cost = invoiceSheet.getRange(i, 7).getValue();        // Column G
      var listPrice = invoiceSheet.getRange(i, 8).getValue();   // Column H
      var colorName = invoiceSheet.getRange(i, 9).getValue();   // Column I
      var fabricName = invoiceSheet.getRange(i, 10).getValue(); // Column J
      var ageGroupName = invoiceSheet.getRange(i, 11).getValue(); // Column K
      var necklineName = invoiceSheet.getRange(i, 12).getValue(); // Column L  
      var targetGenderName = invoiceSheet.getRange(i, 13).getValue(); // Column M
      var collectionsName = invoiceSheet.getRange(i, 14).getValue(); // Column N
      var bulkListing = invoiceSheet.getRange(i, 15).isChecked();      // Column O

      if (title || sizeName || cost || listPrice) {
        if (!(title && sizeName && packaging && condition && cost && listPrice)) {
          SpreadsheetApp.getUi().alert('Please fill all fields for the item in row ' + i);
          scriptProperties.deleteProperty('PROCESSING_INVOICE'); // Clear the flag
          return;
        }

        // --- Convert Names to Metafield Data using the appropriate lookup map ---
        // Use metafield lookup for all product attributes
        var sizeMeta = metafieldNameToMeta[sizeName] || {id: '', type: ''};
        var colorMeta = metafieldNameToMeta[colorName] || {id: '', type: ''};
        var fabricMeta = metafieldNameToMeta[fabricName] || {id: '', type: ''};
        var ageGroupMeta = metafieldNameToMeta[ageGroupName] || {id: '', type: ''};
        var necklineMeta = metafieldNameToMeta[necklineName] || {id: '', type: ''};
        // --- Handle Target Gender ID logic ---
        var targetGenderMeta = {id: '', type: ''};
        if (targetGenderName && targetGenderName.toLowerCase() === 'female') {
          // Use the specific female ID from metafields lookup
          targetGenderMeta = metafieldNameToMeta[targetGenderName] || {id: '', type: ''};
        } else {
          // Default: Set comma-separated value for male/unisex/other (even if nothing selected)
          targetGenderMeta = {
            id: 'gid://shopify/Metaobject/55768154400,gid://shopify/Metaobject/58871677216,gid://shopify/Metaobject/118005104928',
            type: 'shopify--collection'
          };
        }
        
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

        // --- Prepare row for Inventory Sheet (with IDs and Types) ---
        var newInvRow = [
          customerName, customerEmail, customerPhone, new Date(),
          title, sizeName, packaging, condition, shoes, paymentMethod, cost, listPrice, sizeName,
          sizeMeta.id, sizeMeta.type,
          colorName, colorMeta.id, colorMeta.type,
          fabricMeta.id, fabricMeta.type,
          ageGroupMeta.id, ageGroupMeta.type,
          necklineMeta.id, necklineMeta.type,
          targetGenderMeta.id, targetGenderMeta.type,
          collectionsMeta.id, collectionsMeta.type,
          bulkListing,
          sku, transactionId, generateItemId(), "no", ""
        ];
        newRowsForInventory.push(newInvRow);
        
        // --- If bulk listing is checked, also add to bulk listings ---
        if (bulkListing) {
          newRowsForBulkListings.push(newInvRow);
        }
        
        // --- Prepare item for Webhook (with friendly names) ---
        var webhookCollectionName = collectionsName || '';
        
        var webhookItem = {
          "name": title, "size": sizeName, "price": `${listPrice}`,
          "barcode": sku, "condition": condition, "color": colorName,
          "fabric": fabricName, "age_group": ageGroupName, "neckline": necklineName,
          "target_gender": targetGenderName, "packaging": packaging, "collection": webhookCollectionName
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
    
      // Clear POS sheet for next transaction
      invoiceSheet.getRange('B7:O40').clearContent(); // Clear B to O (including bulk listing col)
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
      // --- Get friendly names for webhook payload ---
      var sizeName = row[COL_INV_SIZE_LABEL - 1] || ''; // Direct read from inventory
      var colorName = row[COL_INV_COLOR_LABEL - 1] || ''; // Direct read from inventory
      var fabricName = metafieldIdToName[row[COL_INV_FABRIC_ID - 1]] || '';
      var ageGroupName = metafieldIdToName[row[COL_INV_AGE_GROUP_ID - 1]] || '';
      var necklineName = metafieldIdToName[row[COL_INV_NECKLINE_ID - 1]] || '';
      var targetGenderName = metafieldIdToName[row[COL_INV_TARGET_GENDER_ID - 1]] || '';
      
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

      var item = {
        "name": row[COL_INV_TITLE - 1],
        "price": `${row[COL_INV_LIST_PRICE - 1]}`,
        "barcode": `${row[COL_INV_SKU - 1]}`,
        "condition": `${row[COL_INV_CONDITION - 1]}`,
        "packaging": `${row[COL_INV_PACKAGING - 1]}`,
        "size": sizeName,
        "color": colorName,
        "fabric": fabricName,
        "age_group": ageGroupName,
        "neckline": necklineName,
        "target_gender": targetGenderName,
        "collection": collectionsName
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
