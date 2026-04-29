// =============================================
// Utils.gs — Shared helpers used across all modules
// =============================================

// ---------------------------------------------------------------------------
// Logging
// ---------------------------------------------------------------------------

/**
 * Appends one row to the Logs sheet. Never throws — log failures are silent.
 */
function logAction(action, storeId, reviewId, status, message) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_LOGS);
    if (!sheet) return;
    sheet.appendRow([new Date(), action, storeId || '', reviewId || '', status || '', message || '']);
  } catch (_) {
    console.error('logAction failed:', _);
  }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

/**
 * Returns the value for a key from the Settings sheet, or null if not found.
 * Values are always returned as strings.
 */
function getSettingValue(key) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_SETTINGS);
  if (!sheet || sheet.getLastRow() <= 1) return null;
  const row = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2)
    .getValues()
    .find(r => String(r[SETTINGS_COLS.KEY]) === key);
  return row ? String(row[SETTINGS_COLS.VALUE]) : null;
}

// ---------------------------------------------------------------------------
// Review row lookup
// ---------------------------------------------------------------------------

/**
 * Finds the review row for a given reviewId.
 * Returns { sheet, rowIndex (1-based), rowData (array) }.
 * Throws a descriptive Error if not found.
 */
function _getReviewRowByIdOrThrow(reviewId) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_REVIEWS);
  if (!sheet || sheet.getLastRow() <= 1) {
    throw new Error('Reviews 工作表為空，尚無評論資料。');
  }

  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 18).getValues();
  const idx  = data.findIndex(row => String(row[REVIEWS_COLS.REVIEW_ID]) === String(reviewId));

  if (idx === -1) throw new Error(`找不到評論 ID：${reviewId}`);

  return {
    sheet,
    rowIndex: idx + 2, // +1 for 1-based, +1 for header row
    rowData:  data[idx],
  };
}
