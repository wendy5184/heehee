// =============================================
// Menu.gs — Custom menu & UI action handlers
// =============================================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⭐ 評論管理')
    .addItem('📥 抓取全部分店評論',        'menuFetchAllReviews')
    .addItem('📥 抓取指定分店評論',         'menuFetchSelectedStore')
    .addSeparator()
    .addItem('🤖 為選取列產生 AI 草稿',     'menuGenerateDraftForSelected')
    .addItem('✅ 發佈選取列回覆',           'menuPublishSelected')
    .addSeparator()
    .addItem('🔴 標記需人工處理',            'menuMarkManualReview')
    .addItem('📧 寄送待處理通知',            'menuSendPendingNotifications')
    .addSeparator()
    .addItem('🧪 測試 OpenAI API',           'menuTestOpenAI')
    .addItem('🧪 測試 Google Business Profile API', 'menuTestGBP')
    .addItem('🎭 測試 Mock AI',               'menuTestMockAI')
    .addSeparator()
    .addItem('⚙️ 初始化工作表',              'setupSheets')
    .toUi();
}

// ---------------------------------------------------------------------------
// Menu handlers
// ---------------------------------------------------------------------------

function menuFetchAllReviews() {
  _run(fetchAllStoreReviews);
}

function menuFetchSelectedStore() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const activeSheet = ss.getActiveSheet();

  // If the user is on the Stores sheet, use the selected row's store_id
  if (activeSheet.getName() === CONFIG.SHEET_STORES) {
    const row = activeSheet.getActiveRange().getRow();
    if (row <= 1) { showError('請選取一個分店資料列（非標題列）'); return; }

    const storeId = String(activeSheet.getRange(row, STORES_COLS.STORE_ID + 1).getValue()).trim();
    if (!storeId) { showError('該列 store_id 為空'); return; }

    _run(() => {
      const count = fetchReviewsByStore(storeId);
      ui.alert(`分店「${storeId}」新增 ${count} 筆評論。`);
    });
    return;
  }

  // Otherwise show a selection list
  const stores = _getActiveStores();
  if (stores.length === 0) { showError('找不到 active = TRUE 的分店'); return; }

  const options = stores
    .map((s, i) =>
      `${i + 1}. ${s[STORES_COLS.BRAND_NAME]} ${s[STORES_COLS.LOCATION_NAME]} ` +
      `(${s[STORES_COLS.STORE_ID]})`
    ).join('\n');

  const result = ui.prompt('選取分店', `請輸入編號：\n\n${options}`, ui.ButtonSet.OK_CANCEL);
  if (result.getSelectedButton() !== ui.Button.OK) return;

  const idx = parseInt(result.getResponseText().trim(), 10) - 1;
  if (isNaN(idx) || idx < 0 || idx >= stores.length) { showError('無效的編號'); return; }

  _run(() => {
    const storeId = stores[idx][STORES_COLS.STORE_ID];
    const count   = fetchReviewsByStore(storeId);
    ui.alert(`分店「${storeId}」新增 ${count} 筆評論。`);
  });
}

function menuGenerateDraftForSelected() {
  const sheet = _requireReviewsSheet(); if (!sheet) return;

  const rows = _getSelectedReviewRows(sheet);
  if (rows.length === 0) { showError('請選取至少一個評論列'); return; }

  const ui      = SpreadsheetApp.getUi();
  const confirm = ui.alert(
    '確認',
    `將為 ${rows.length} 筆評論執行 AI 分類＋草稿，繼續？`,
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  let success = 0, failed = 0;
  rows.forEach(({ reviewId }) => {
    try {
      classifyAndGenerateDraft(reviewId);
      success++;
      Utilities.sleep(400);
    } catch (e) {
      failed++;
      logAction('DRAFT_ERROR', '', reviewId, 'error', e.message);
    }
  });
  ui.alert(`完成：成功 ${success} 筆，失敗 ${failed} 筆。`);
}

function menuPublishSelected() {
  const sheet = _requireReviewsSheet(); if (!sheet) return;

  const rows = _getSelectedReviewRows(sheet);
  if (rows.length === 0) { showError('請選取至少一個評論列'); return; }

  const ui      = SpreadsheetApp.getUi();
  const confirm = ui.alert(
    '⚠️ 確認發佈',
    `即將發佈 ${rows.length} 筆回覆到 Google，此操作無法撤銷！\n\n繼續？`,
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  let success = 0, failed = 0, errMsgs = [];
  rows.forEach(({ reviewId }) => {
    try {
      replyToReview(reviewId);
      success++;
      Utilities.sleep(CONFIG.AUTO_REPLY_DELAY_MS);
    } catch (e) {
      failed++;
      errMsgs.push(`${reviewId}: ${e.message}`);
    }
  });

  let msg = `完成：成功發佈 ${success} 筆，失敗 ${failed} 筆。`;
  if (errMsgs.length) msg += `\n\n失敗詳情：\n${errMsgs.slice(0, 5).join('\n')}`;
  ui.alert(msg);
}

function menuMarkManualReview() {
  const sheet = _requireReviewsSheet(); if (!sheet) return;

  const range    = sheet.getActiveRange();
  const startRow = range.getRow();
  const numRows  = range.getNumRows();
  if (startRow <= 1) { showError('請選取資料列（非標題列）'); return; }

  const ui     = SpreadsheetApp.getUi();
  const result = ui.prompt('標記人工處理', '請輸入備注（選填）：', ui.ButtonSet.OK_CANCEL);
  if (result.getSelectedButton() !== ui.Button.OK) return;

  const note = result.getResponseText().trim();
  for (let r = startRow; r < startRow + numRows; r++) {
    if (r <= 1) continue;
    sheet.getRange(r, REVIEWS_COLS.STATUS + 1).setValue('manual_review');
    if (note) {
      const existing = sheet.getRange(r, REVIEWS_COLS.NOTE + 1).getValue();
      sheet.getRange(r, REVIEWS_COLS.NOTE + 1).setValue(
        (existing ? existing + '\n' : '') + `[人工標記] ${note}`
      );
    }
  }
  ui.alert(`已標記 ${numRows} 筆為「manual_review」。`);
}

function menuSendPendingNotifications() {
  _run(sendPendingNotifications);
}

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function menuTestOpenAI() {
  const ui = SpreadsheetApp.getUi();
  _run(() => {
    const apiKey = getSettingValue('OPENAI_API_KEY') || CONFIG.OPENAI_API_KEY;
    if (!apiKey || apiKey.startsWith('TODO')) {
      throw new Error('請先在 Settings 工作表填入 OPENAI_API_KEY');
    }
    const result = _callOpenAI(
      apiKey,
      '你是測試 AI，請簡短回應。',
      '請用繁體中文回覆：OpenAI API 連線測試成功',
      60
    );
    ui.alert('✅ OpenAI API 測試成功', result, ui.ButtonSet.OK);
  });
}

function menuTestGBP() {
  const ui = SpreadsheetApp.getUi();
  _run(() => {
    const token = ScriptApp.getOAuthToken();
    if (!token) throw new Error('無法取得 OAuth Token，請確認授權已完成。');

    const url      = `${CONFIG.GBP_ACCOUNTS_BASE_URL}/accounts`;
    const response = UrlFetchApp.fetch(url, {
      headers:            { Authorization: `Bearer ${token}` },
      muteHttpExceptions: true,
    });

    const statusCode = response.getResponseCode();
    const body       = response.getContentText();

    if (statusCode !== 200) throw new Error(`HTTP ${statusCode}: ${body.substring(0, 300)}`);

    const accounts = JSON.parse(body).accounts || [];
    const list = accounts
      .map(a => `• ${a.accountName}  →  ${a.name}`)
      .join('\n') || '（無帳號資料）';

    ui.alert(
      '✅ Google Business Profile API 連線成功',
      `找到 ${accounts.length} 個帳號：\n\n${list}\n\n` +
      '請將 name 欄的值（accounts/XXXXXXXXXX）填入 Stores 工作表的 google_account_id 欄。',
      ui.ButtonSet.OK
    );
  });
}

function menuTestMockAI() {
  const ui = SpreadsheetApp.getUi();
  if (getSettingValue('MOCK_AI_ENABLED') !== 'TRUE') {
    showError(
      'MOCK_AI_ENABLED 目前不是 TRUE。\n\n' +
      '請先到 Settings 工作表將 MOCK_AI_ENABLED 的值改為 TRUE，再重新執行。'
    );
    return;
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getName() === CONFIG.SHEET_REVIEWS) {
    const rows = _getSelectedReviewRows(sheet);
    if (rows.length > 0) {
      let success = 0;
      rows.forEach(({ reviewId }) => {
        try { classifyAndGenerateDraft(reviewId); success++; } catch (_) {}
      });
      ui.alert(
        '🎭 Mock AI 測試完成',
        `已對 ${success} 筆評論寫入固定 Mock 結果：\n\n` +
        `ai_category  : 服務體驗\n` +
        `ai_risk_level: low\n` +
        `ai_summary   : 這是測試用摘要\n` +
        `ai_reply_draft: 您好，謝謝您的回饋，我們會將您的意見提供給門市團隊參考並持續改善。`,
        ui.ButtonSet.OK
      );
      return;
    }
  }

  // No review selected — just show what Mock mode returns
  ui.alert(
    '🎭 Mock AI 模式已啟用',
    'MOCK_AI_ENABLED = TRUE，呼叫 AI 時將略過 OpenAI API，固定回傳：\n\n' +
    'ai_category  : 服務體驗\n' +
    'ai_risk_level: low\n' +
    'ai_summary   : 這是測試用摘要\n' +
    'ai_reply_draft: 您好，謝謝您的回饋，我們會將您的意見提供給門市團隊參考並持續改善。\n\n' +
    '切換到 Reviews 工作表並選取評論列，再執行此選單可直接寫入 Mock 結果。',
    ui.ButtonSet.OK
  );
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function _requireReviewsSheet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getName() !== CONFIG.SHEET_REVIEWS) {
    showError('請先切換到 Reviews 工作表再執行此操作。');
    return null;
  }
  return sheet;
}

function _getSelectedReviewRows(sheet) {
  const range    = sheet.getActiveRange();
  const startRow = range.getRow();
  const numRows  = range.getNumRows();
  const rows     = [];
  for (let r = startRow; r < startRow + numRows; r++) {
    if (r <= 1) continue;
    const reviewId = String(sheet.getRange(r, REVIEWS_COLS.REVIEW_ID + 1).getValue()).trim();
    if (reviewId) rows.push({ row: r, reviewId });
  }
  return rows;
}

/** Runs fn(), shows a formatted error alert if it throws. */
function _run(fn) {
  try {
    fn();
  } catch (e) {
    showError(e.message);
  }
}

function showError(message) {
  SpreadsheetApp.getUi().alert('❌ 錯誤', message, SpreadsheetApp.getUi().ButtonSet.OK);
}
