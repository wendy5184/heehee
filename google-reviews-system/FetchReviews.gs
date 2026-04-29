// =============================================
// FetchReviews.gs — Google Business Profile API
// =============================================
//
// Prerequisites (TODO checklist):
//  1. In Google Cloud Console → APIs & Services → Library, enable:
//       - "My Business Reviews API"
//       - "My Business Account Management API"
//  2. Under OAuth consent screen, add scope:
//       https://www.googleapis.com/auth/business.manage
//  3. In Stores sheet, set google_account_id = "accounts/<ACCOUNT_ID>"
//     and google_location_id = "locations/<LOCATION_ID>".
//     You can find these by running menuTestGBP() first to list your accounts,
//     then calling _listLocations(accountName) in the script console.
//  4. Set active = TRUE for the stores you want to fetch.

/**
 * Fetches reviews for every store with active = TRUE.
 */
function fetchAllStoreReviews() {
  const stores = _getActiveStores();
  if (stores.length === 0) {
    SpreadsheetApp.getUi().alert(
      '找不到啟用的分店。\n請在 Stores 工作表將 active 設為 TRUE。'
    );
    return;
  }

  let totalNew = 0;
  stores.forEach(store => {
    const storeId = store[STORES_COLS.STORE_ID];
    try {
      logAction('FETCH_START', storeId, '', 'running',
        `開始抓取 ${store[STORES_COLS.LOCATION_NAME]}`);
      const count = fetchReviewsByStore(storeId);
      totalNew += count;
      Utilities.sleep(CONFIG.AUTO_REPLY_DELAY_MS);
    } catch (e) {
      logAction('FETCH_ERROR', storeId, '', 'error', e.message);
    }
  });

  SpreadsheetApp.getUi().alert(`完成！共新增 ${totalNew} 筆評論。`);
}

/**
 * Fetches reviews for one store. Returns the number of newly saved rows.
 */
function fetchReviewsByStore(storeId) {
  const store = _getStoreById(storeId);
  if (!store) throw new Error(`找不到分店 ID: ${storeId}`);

  const accountId  = store[STORES_COLS.GOOGLE_ACCOUNT_ID];
  const locationId = store[STORES_COLS.GOOGLE_LOCATION_ID];

  if (!accountId  || String(accountId).startsWith('TODO') ||
      !locationId || String(locationId).startsWith('TODO')) {
    throw new Error(
      `分店 ${storeId} 的 Google Account ID 或 Location ID 尚未設定。` +
      '請填入 accounts/<ID> 及 locations/<ID> 格式的值。'
    );
  }

  const reviews = _fetchReviewsFromGBP(accountId, locationId);
  const newCount = saveReviewsToSheet(reviews, store);
  logAction('FETCH_COMPLETE', storeId, '', 'success',
    `取得 ${reviews.length} 筆，新增 ${newCount} 筆`);
  return newCount;
}

/**
 * Calls GBP Reviews API and returns the raw review objects.
 */
function _fetchReviewsFromGBP(accountId, locationId) {
  const accountPath  = accountId.startsWith('accounts/')  ? accountId  : `accounts/${accountId}`;
  const locationPath = locationId.startsWith('locations/') ? locationId : `locations/${locationId}`;

  const url = `${CONFIG.GBP_REVIEWS_BASE_URL}/${accountPath}/${locationPath}/reviews` +
              `?pageSize=${CONFIG.MAX_REVIEWS_PER_FETCH}`;

  const token    = ScriptApp.getOAuthToken();
  const response = UrlFetchApp.fetch(url, {
    method:  'GET',
    headers: { Authorization: `Bearer ${token}` },
    muteHttpExceptions: true,
  });

  const statusCode = response.getResponseCode();
  if (statusCode !== 200) {
    throw new Error(
      `GBP API 錯誤 (HTTP ${statusCode}): ${response.getContentText().substring(0, 300)}`
    );
  }

  return (JSON.parse(response.getContentText()).reviews) || [];
}

/**
 * Writes new reviews to the Reviews sheet (skips existing review_ids).
 * Returns the count of rows actually written.
 */
function saveReviewsToSheet(reviews, store) {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_REVIEWS);

  // Build a Set of already-saved IDs to avoid duplicates
  const existingIds = new Set();
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, REVIEWS_COLS.REVIEW_ID + 1, lastRow - 1, 1)
      .getValues()
      .forEach(r => existingIds.add(String(r[0])));
  }

  const storeId      = store[STORES_COLS.STORE_ID];
  const brandName    = store[STORES_COLS.BRAND_NAME];
  const locationName = store[STORES_COLS.LOCATION_NAME];

  const newRows = [];
  reviews.forEach(review => {
    const reviewId = _extractReviewId(review.name);
    if (existingIds.has(reviewId)) return;

    const row = new Array(18).fill('');
    row[REVIEWS_COLS.REVIEW_ID]     = reviewId;
    row[REVIEWS_COLS.STORE_ID]      = storeId;
    row[REVIEWS_COLS.BRAND_NAME]    = brandName;
    row[REVIEWS_COLS.LOCATION_NAME] = locationName;
    row[REVIEWS_COLS.REVIEWER_NAME] = review.reviewer?.displayName || '匿名';
    row[REVIEWS_COLS.RATING]        = _starRatingToNumber(review.starRating);
    row[REVIEWS_COLS.COMMENT]       = review.comment || '';
    row[REVIEWS_COLS.CREATE_TIME]   = review.createTime ? new Date(review.createTime) : '';
    row[REVIEWS_COLS.UPDATE_TIME]   = review.updateTime ? new Date(review.updateTime) : '';
    row[REVIEWS_COLS.STATUS]        = 'pending';
    newRows.push(row);
  });

  if (newRows.length > 0) {
    const startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, newRows.length, 18).setValues(newRows);

    // Format date columns
    const dateFmt = 'yyyy/MM/dd HH:mm';
    sheet.getRange(startRow, REVIEWS_COLS.CREATE_TIME + 1, newRows.length, 1).setNumberFormat(dateFmt);
    sheet.getRange(startRow, REVIEWS_COLS.UPDATE_TIME + 1, newRows.length, 1).setNumberFormat(dateFmt);
  }

  return newRows.length;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function _extractReviewId(reviewName) {
  if (!reviewName) {
    return `review_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  const parts = reviewName.split('/');
  return parts[parts.length - 1];
}

function _starRatingToNumber(starRating) {
  return { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, STAR_RATING_UNSPECIFIED: 0 }[starRating] || 0;
}

function _getActiveStores() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_STORES);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 10)
    .getValues()
    .filter(row => String(row[STORES_COLS.ACTIVE]).toUpperCase() === 'TRUE');
}

function _getStoreById(storeId) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_STORES);
  if (!sheet || sheet.getLastRow() <= 1) return null;
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 10)
    .getValues()
    .find(row => String(row[STORES_COLS.STORE_ID]) === String(storeId)) || null;
}

/**
 * Helper you can call from the Apps Script console to discover location IDs.
 * Usage: Logger.log(_listLocations('accounts/XXXXXXXXXX'));
 */
function _listLocations(accountName) {
  const url      = `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title`;
  const token    = ScriptApp.getOAuthToken();
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    muteHttpExceptions: true,
  });
  return response.getContentText();
}
