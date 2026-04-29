// =============================================
// ReplyManager.gs — Reply publishing & auto-reply
// =============================================

/**
 * Publishes the reply for one review to Google Business Profile.
 *
 * Rules enforced before publishing:
 *  - status must be 'approved' (or final_reply must be manually filled)
 *  - high-risk reviews MUST have status = 'approved' (no auto-publish)
 *  - review must not already be in 'replied' status
 *  - reply text must not be empty
 */
function replyToReview(reviewId) {
  const { sheet, rowIndex, rowData } = _getReviewRowByIdOrThrow(reviewId);

  const status      = rowData[REVIEWS_COLS.STATUS];
  const finalReply  = String(rowData[REVIEWS_COLS.FINAL_REPLY]  || '').trim();
  const aiDraft     = String(rowData[REVIEWS_COLS.AI_REPLY_DRAFT] || '').trim();
  const riskLevel   = rowData[REVIEWS_COLS.AI_RISK_LEVEL];
  const storeId     = rowData[REVIEWS_COLS.STORE_ID];

  // --- Safety gates ---
  if (status === 'replied') {
    throw new Error('此評論已發佈過回覆，請勿重複發佈。');
  }

  if (riskLevel === 'high' && status !== 'approved') {
    throw new Error(
      '高風險評論不可自動發佈。\n' +
      '請人工審核後將 status 改為 approved 再發佈。'
    );
  }

  if (status !== 'approved' && !finalReply) {
    throw new Error(
      '尚未核准。請將 status 設為 approved 或填寫 final_reply 欄位後再發佈。'
    );
  }

  const replyText = finalReply || aiDraft;
  if (!replyText) {
    throw new Error('回覆內容為空。請先產生 AI 草稿或填寫 final_reply。');
  }

  // --- Get store credentials ---
  const store = _getStoreById(storeId);
  if (!store) throw new Error(`找不到分店 ID: ${storeId}`);

  const accountId  = store[STORES_COLS.GOOGLE_ACCOUNT_ID];
  const locationId = store[STORES_COLS.GOOGLE_LOCATION_ID];

  // --- Publish ---
  _publishReplyToGBP(accountId, locationId, reviewId, replyText);

  // --- Update sheet ---
  sheet.getRange(rowIndex, REVIEWS_COLS.STATUS + 1).setValue('replied');
  sheet.getRange(rowIndex, REVIEWS_COLS.REPLIED_AT + 1).setValue(new Date());
  if (!finalReply) {
    sheet.getRange(rowIndex, REVIEWS_COLS.FINAL_REPLY + 1).setValue(replyText);
  }

  logAction('REPLY_PUBLISHED', storeId, reviewId, 'success', '回覆發佈成功');
}

/**
 * Calls the GBP Reviews API to PUT a reply.
 */
function _publishReplyToGBP(accountId, locationId, reviewId, replyText) {
  const accountPath  = accountId.startsWith('accounts/')  ? accountId  : `accounts/${accountId}`;
  const locationPath = locationId.startsWith('locations/') ? locationId : `locations/${locationId}`;

  const url   = `${CONFIG.GBP_REVIEWS_BASE_URL}/${accountPath}/${locationPath}/reviews/${reviewId}/reply`;
  const token = ScriptApp.getOAuthToken();

  const response = UrlFetchApp.fetch(url, {
    method:  'PUT',
    headers: {
      Authorization:  `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    payload:            JSON.stringify({ comment: replyText }),
    muteHttpExceptions: true,
  });

  const statusCode = response.getResponseCode();
  if (statusCode !== 200) {
    throw new Error(
      `GBP 發佈回覆失敗 (HTTP ${statusCode}): ${response.getContentText().substring(0, 300)}`
    );
  }
}

/**
 * Scans Reviews sheet and auto-publishes ai_drafted low-risk rows
 * for stores that have auto_reply_enabled = TRUE.
 * Also requires the global setting AUTO_REPLY_LOW_RISK = TRUE.
 *
 * This function is meant to be called from a time-driven trigger.
 */
function autoReplyEligibleReviews() {
  if (getSettingValue('AUTO_REPLY_LOW_RISK') !== 'TRUE') return;

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_REVIEWS);
  if (!sheet || sheet.getLastRow() <= 1) return;

  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 18).getValues();

  data.forEach((row, idx) => {
    const status    = row[REVIEWS_COLS.STATUS];
    const riskLevel = row[REVIEWS_COLS.AI_RISK_LEVEL];
    const reviewId  = String(row[REVIEWS_COLS.REVIEW_ID] || '');
    const storeId   = row[REVIEWS_COLS.STORE_ID];
    const draft     = String(row[REVIEWS_COLS.AI_REPLY_DRAFT] || '').trim();

    if (status !== 'ai_drafted' || riskLevel !== 'low' || !draft || !reviewId) return;

    const store = _getStoreById(storeId);
    if (!store) return;
    const storeAutoReply = String(store[STORES_COLS.AUTO_REPLY_ENABLED]).toUpperCase();
    if (storeAutoReply !== 'TRUE') return;

    try {
      const rowIndex = idx + 2;
      sheet.getRange(rowIndex, REVIEWS_COLS.STATUS + 1).setValue('approved');
      sheet.getRange(rowIndex, REVIEWS_COLS.FINAL_REPLY + 1).setValue(draft);
      replyToReview(reviewId);
      Utilities.sleep(CONFIG.AUTO_REPLY_DELAY_MS);
    } catch (e) {
      logAction('AUTO_REPLY_ERROR', storeId, reviewId, 'error', e.message);
    }
  });
}
