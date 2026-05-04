// =============================================
// Setup.gs — Sheet initialisation
// =============================================

/**
 * Creates all required sheets with headers, data-validation rules,
 * conditional formatting, and sample rows.
 * Run this once after opening the spreadsheet for the first time.
 */
function setupSheets() {
  const ui = SpreadsheetApp.getUi();
  const confirm = ui.alert(
    '初始化工作表',
    '這將建立所有必要的工作表（不會刪除已有工作表）。繼續？',
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  _setupStoresSheet(ss);
  _setupReviewsSheet(ss);
  _setupTemplatesSheet(ss);
  _setupSettingsSheet(ss);
  _setupLogsSheet(ss);

  ui.alert(
    '初始化完成！\n\n' +
    '下一步：\n' +
    '1. 在 Stores 工作表填入分店資訊\n' +
    '2. 在 Settings 工作表填入 OPENAI_API_KEY\n' +
    '3. 確認 Google Cloud Console 已啟用 My Business Reviews API\n' +
    '4. 使用「測試」選單確認 API 連線正常'
  );
}

// ---------------------------------------------------------------------------
// Individual sheet builders
// ---------------------------------------------------------------------------

function _setupStoresSheet(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_STORES);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_STORES);

  const headers = [
    'store_id', 'brand_name', 'location_name',
    'google_account_id', 'google_location_id',
    'manager_email', 'cc_email', 'auto_reply_enabled',
    'brand_tone', 'active',
  ];
  _setHeaders(sheet, headers);
  _formatHeaderRow(sheet);

  // Boolean validation for auto_reply_enabled and active
  const boolRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['TRUE', 'FALSE'], true).build();
  sheet.getRange(2, STORES_COLS.AUTO_REPLY_ENABLED + 1, 200, 1).setDataValidation(boolRule);
  sheet.getRange(2, STORES_COLS.ACTIVE + 1,             200, 1).setDataValidation(boolRule);

  // Sample row (only if sheet is empty)
  if (sheet.getLastRow() <= 1) {
    sheet.getRange(2, 1, 1, headers.length).setValues([[
      'STORE_001',
      '品牌名稱',
      '台北信義店',
      'TODO: accounts/1234567890',   // TODO: Google Business Account ID
      'TODO: locations/9876543210',  // TODO: Google Business Location ID
      'TODO: manager@example.com',
      'TODO: cc@example.com',
      'FALSE',
      '親切、專業、簡潔，以「您」稱呼客人，代表店家表達感謝或歉意',
      'FALSE',
    ]]);
  }

  sheet.setColumnWidths(1, headers.length, 165);
}

function _setupReviewsSheet(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_REVIEWS);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_REVIEWS);

  const headers = [
    'review_id', 'store_id', 'brand_name', 'location_name',
    'reviewer_name', 'rating', 'comment',
    'create_time', 'update_time',
    'ai_category', 'ai_risk_level', 'ai_summary',
    'ai_reply_draft', 'final_reply', 'status',
    'assigned_to', 'replied_at', 'note',
  ];
  _setHeaders(sheet, headers);
  _formatHeaderRow(sheet);

  // Status dropdown
  const statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(
      ['pending', 'ai_drafted', 'approved', 'manual_review', 'replied', 'skipped'],
      true
    ).build();
  sheet.getRange(2, REVIEWS_COLS.STATUS + 1, 2000, 1).setDataValidation(statusRule);

  // Risk-level conditional formatting
  const riskCol  = sheet.getRange(2, REVIEWS_COLS.AI_RISK_LEVEL + 1, 2000, 1);
  const cfRules  = sheet.getConditionalFormatRules();
  cfRules.push(
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('high').setBackground('#f4c7c3').setRanges([riskCol]).build()
  );
  cfRules.push(
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('medium').setBackground('#fce8b2').setRanges([riskCol]).build()
  );
  cfRules.push(
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('low').setBackground('#b7e1cd').setRanges([riskCol]).build()
  );
  sheet.setConditionalFormatRules(cfRules);

  // Column widths for readability
  sheet.setColumnWidth(REVIEWS_COLS.COMMENT + 1,        300);
  sheet.setColumnWidth(REVIEWS_COLS.AI_SUMMARY + 1,     220);
  sheet.setColumnWidth(REVIEWS_COLS.AI_REPLY_DRAFT + 1, 360);
  sheet.setColumnWidth(REVIEWS_COLS.FINAL_REPLY + 1,    360);
  sheet.setColumnWidth(REVIEWS_COLS.NOTE + 1,           220);

  sheet.setFrozenRows(1);
}

function _setupTemplatesSheet(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_TEMPLATES);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_TEMPLATES);

  const headers = ['category', 'risk_level', 'template_name', 'template_content', 'active'];
  _setHeaders(sheet, headers);
  _formatHeaderRow(sheet);

  if (sheet.getLastRow() <= 1) {
    const templates = [
      [
        'positive_feedback', 'low', '感謝好評',
        '親愛的 {reviewer_name}，\n\n感謝您的寶貴評價與支持！您的肯定是我們持續進步的動力，期待您再次光臨。\n\n{brand_name} {location_name}',
        'TRUE',
      ],
      [
        'service_complaint', 'medium', '服務問題致歉',
        '親愛的 {reviewer_name}，\n\n感謝您撥冗留下意見。對於您這次的體驗未能達到期待，我們深感抱歉。您的回饋對我們非常重要，我們將認真檢討並改善。如有任何疑問，歡迎透過官方管道與我們聯繫。\n\n{brand_name} {location_name}',
        'TRUE',
      ],
      [
        'food_safety', 'high', '食安相關（保守）',
        '親愛的 {reviewer_name}，\n\n感謝您的反映。食品安全是我們最重視的事項，我們已將您的意見轉交相關部門調查處理。如需進一步溝通，請透過官方客服管道聯繫我們。\n\n{brand_name} {location_name}',
        'TRUE',
      ],
      [
        'general_complaint', 'medium', '一般客訴',
        '親愛的 {reviewer_name}，\n\n感謝您的意見回饋。對於您的不愉快體驗，我們誠心致歉，您的建議將協助我們持續改善服務品質。\n\n{brand_name} {location_name}',
        'TRUE',
      ],
      [
        'no_comment', 'low', '純評分無留言',
        '感謝您的評分與支持！很高興為您服務，期待您再次光臨。\n\n{brand_name} {location_name}',
        'TRUE',
      ],
    ];
    sheet.getRange(2, 1, templates.length, headers.length).setValues(templates);
  }

  sheet.setColumnWidth(TEMPLATES_COLS.TEMPLATE_CONTENT + 1, 420);
}

function _setupSettingsSheet(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_SETTINGS);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_SETTINGS);

  const headers = ['key', 'value', 'note'];
  _setHeaders(sheet, headers);
  _formatHeaderRow(sheet);

  if (sheet.getLastRow() <= 1) {
    const settings = [
      ['OPENAI_API_KEY',      'TODO: sk-your-key-here',               'OpenAI API 金鑰（必填）'],
      ['OPENAI_MODEL',        'gpt-4o',                                '使用的 OpenAI 模型'],
      ['MAX_REPLY_LENGTH',    '200',                                   '回覆最大字數'],
      ['AUTO_REPLY_LOW_RISK', 'FALSE',                                 '低風險評論是否自動發佈（需同時開啟分店 auto_reply_enabled）'],
      ['NOTIFICATION_ENABLED','TRUE',                                  '是否啟用 Email 通知'],
      ['HIGH_RISK_KEYWORDS',  '食安,中毒,受傷,法律,告,律師,媒體,記者,個資,不實', '高風險關鍵字，逗號分隔'],
      ['MOCK_AI_ENABLED',     'TRUE',                                          '測試模式：TRUE = 不呼叫 OpenAI，回傳固定結果；正式上線前請改為 FALSE'],
    ];
    sheet.getRange(2, 1, settings.length, headers.length).setValues(settings);
  }

  sheet.setColumnWidth(SETTINGS_COLS.VALUE + 1, 320);
  sheet.setColumnWidth(SETTINGS_COLS.NOTE + 1,  280);
}

function _setupLogsSheet(ss) {
  let sheet = ss.getSheetByName(CONFIG.SHEET_LOGS);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_LOGS);

  const headers = ['timestamp', 'action', 'store_id', 'review_id', 'status', 'message'];
  _setHeaders(sheet, headers);
  _formatHeaderRow(sheet);
  sheet.setColumnWidth(LOGS_COLS.MESSAGE + 1, 420);
  sheet.setFrozenRows(1);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function _setHeaders(sheet, headers) {
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
}

function _formatHeaderRow(sheet) {
  const cols = sheet.getLastColumn() || 1;
  sheet.getRange(1, 1, 1, cols)
    .setBackground('#4a86e8')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  sheet.setFrozenRows(1);
}
