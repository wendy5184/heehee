// =============================================
// Notifications.gs — Email notifications
// =============================================

/**
 * Sends an HTML notification email to the manager (and cc) of the store
 * that owns the given review.
 */
function notifyManager(reviewId) {
  if (getSettingValue('NOTIFICATION_ENABLED') === 'FALSE') return;

  const { rowData } = _getReviewRowByIdOrThrow(reviewId);

  const storeId      = rowData[REVIEWS_COLS.STORE_ID];
  const store        = _getStoreById(storeId);
  if (!store) throw new Error(`找不到分店 ID: ${storeId}`);

  const managerEmail = String(store[STORES_COLS.MANAGER_EMAIL] || '').trim();
  const ccEmail      = String(store[STORES_COLS.CC_EMAIL]      || '').trim();

  if (!managerEmail || managerEmail.startsWith('TODO')) {
    throw new Error(`分店 ${storeId} 的 manager_email 尚未設定。`);
  }

  const brandName    = rowData[REVIEWS_COLS.BRAND_NAME];
  const locationName = rowData[REVIEWS_COLS.LOCATION_NAME];
  const reviewerName = rowData[REVIEWS_COLS.REVIEWER_NAME];
  const rating       = Number(rowData[REVIEWS_COLS.RATING]) || 0;
  const comment      = rowData[REVIEWS_COLS.COMMENT]      || '';
  const aiCategory   = rowData[REVIEWS_COLS.AI_CATEGORY]  || '未分類';
  const riskLevel    = rowData[REVIEWS_COLS.AI_RISK_LEVEL]|| '';
  const aiSummary    = rowData[REVIEWS_COLS.AI_SUMMARY]   || '';
  const aiDraft      = rowData[REVIEWS_COLS.AI_REPLY_DRAFT]|| '';
  const status       = rowData[REVIEWS_COLS.STATUS]        || '';
  const createTime   = rowData[REVIEWS_COLS.CREATE_TIME];

  const riskColor = { high: '#d32f2f', medium: '#f57c00', low: '#388e3c' }[riskLevel] || '#555';
  const riskLabel = { high: '高風險', medium: '中風險', low: '低風險' }[riskLevel] || riskLevel;
  const isUrgent  = riskLevel === 'high';

  const stars     = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
  const timeStr   = createTime
    ? Utilities.formatDate(new Date(createTime), 'Asia/Taipei', 'yyyy/MM/dd HH:mm')
    : '未知';

  const ssUrl  = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  const subject =
    `[${isUrgent ? '緊急' : '待處理'}] ${brandName} ${locationName} ` +
    `收到新評論 — ${rating}星 / ${riskLabel}`;

  const htmlBody = `
<html><body style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#333">
  <h2 style="color:${riskColor};margin-bottom:4px">
    ${isUrgent ? '⚠️ 緊急：' : ''}Google 評論待處理通知
  </h2>
  <p style="color:#888;font-size:13px;margin-top:0">系統自動通知 · ${new Date().toLocaleString('zh-TW')}</p>

  <table style="width:100%;border-collapse:collapse;font-size:14px">
    ${_tr('分店',     `${brandName} ${locationName}`)}
    ${_tr('評論者',   reviewerName)}
    ${_tr('星等',     `${stars} (${rating}/5)`)}
    ${_tr('評論時間', timeStr)}
    ${_tr('AI 分類',  aiCategory)}
    ${_tr('風險等級', `<span style="font-weight:bold;color:${riskColor}">${riskLabel}</span>`)}
    ${_tr('AI 摘要',  aiSummary || '—')}
    ${_tr('目前狀態', status)}
  </table>

  <h3 style="margin-top:20px">評論內容</h3>
  <div style="background:#fff9c4;padding:12px;border-left:4px solid #fbc02d;
              white-space:pre-wrap;font-size:14px">
${_escHtml(comment) || '（無文字評論）'}
  </div>

  ${aiDraft ? `
  <h3 style="margin-top:20px">AI 回覆草稿</h3>
  <div style="background:#e8f5e9;padding:12px;border-left:4px solid #4caf50;
              white-space:pre-wrap;font-size:14px">
${_escHtml(aiDraft)}
  </div>` : ''}

  ${isUrgent ? `
  <div style="background:#ffebee;padding:14px;border:2px solid #d32f2f;
              border-radius:4px;margin:20px 0;font-size:14px">
    <strong style="color:#d32f2f">⚠️ 高風險評論 — 必須人工審核</strong><br><br>
    此評論涉及高風險內容，AI 草稿僅供參考，<strong>不會自動發佈</strong>。<br>
    請確認回覆內容後，在後台將狀態改為 <code>approved</code> 再手動發佈。
  </div>` : ''}

  <p style="margin-top:24px">
    <a href="${ssUrl}"
       style="background:#1a73e8;color:#fff;padding:10px 22px;
              text-decoration:none;border-radius:4px;font-size:14px">
      前往管理後台審核
    </a>
  </p>

  <hr style="margin-top:36px;border:none;border-top:1px solid #eee">
  <p style="color:#aaa;font-size:11px">
    評論 ID: ${reviewId} ·
    此郵件由 Google 評論 AI 管理系統自動發送，請勿直接回覆。
  </p>
</body></html>`;

  const mailOptions = {
    htmlBody,
    name: `${brandName} 評論管理系統`,
  };
  if (ccEmail && !ccEmail.startsWith('TODO') && ccEmail !== '') {
    mailOptions.cc = ccEmail;
  }

  GmailApp.sendEmail(managerEmail, subject, '', mailOptions);
  logAction('NOTIFY_MANAGER', storeId, reviewId, 'success',
    `通知已寄至 ${managerEmail}`);
}

/**
 * Sends notifications for every review currently in a pending-action status.
 */
function sendPendingNotifications() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_REVIEWS);
  if (!sheet || sheet.getLastRow() <= 1) {
    SpreadsheetApp.getUi().alert('Reviews 工作表尚無資料。');
    return;
  }

  const PENDING_STATUSES = new Set(['pending', 'ai_drafted', 'manual_review']);
  const data             = sheet.getRange(2, 1, sheet.getLastRow() - 1, 18).getValues();
  let sent = 0, failed = 0;

  data.forEach(row => {
    const reviewId = String(row[REVIEWS_COLS.REVIEW_ID] || '');
    if (!reviewId || !PENDING_STATUSES.has(row[REVIEWS_COLS.STATUS])) return;
    try {
      notifyManager(reviewId);
      sent++;
      Utilities.sleep(1200); // stay within Gmail quota
    } catch (e) {
      failed++;
      logAction('NOTIFY_ERROR', row[REVIEWS_COLS.STORE_ID], reviewId, 'error', e.message);
    }
  });

  SpreadsheetApp.getUi().alert(`通知完成：寄出 ${sent} 封，失敗 ${failed} 封。`);
}

// ---------------------------------------------------------------------------
// HTML helpers
// ---------------------------------------------------------------------------

function _tr(label, value) {
  return `
  <tr>
    <td style="padding:7px 10px;background:#f5f5f5;font-weight:bold;
               white-space:nowrap;width:90px;border-bottom:1px solid #eee">${label}</td>
    <td style="padding:7px 10px;border-bottom:1px solid #eee">${value}</td>
  </tr>`;
}

function _escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
