// =============================================
// AIProcessor.gs — OpenAI classification & draft generation
// =============================================

// ---------------------------------------------------------------------------
// classifyReviewWithAI(reviewRowData)
//   Input : one row array from the Reviews sheet
//   Output: { ai_category, ai_risk_level, ai_summary }
// ---------------------------------------------------------------------------

// Fixed mock values returned when MOCK_AI_ENABLED = TRUE in Settings sheet
const MOCK_CLASSIFICATION = {
  ai_category:  '服務體驗',
  ai_risk_level: 'low',
  ai_summary:   '這是測試用摘要',
};
const MOCK_DRAFT = '您好，謝謝您的回饋，我們會將您的意見提供給門市團隊參考並持續改善。';

function _isMockEnabled() {
  return getSettingValue('MOCK_AI_ENABLED') === 'TRUE';
}

function classifyReviewWithAI(reviewRowData) {
  if (_isMockEnabled()) return Object.assign({}, MOCK_CLASSIFICATION);

  const apiKey = _getApiKey();
  const comment = String(reviewRowData[REVIEWS_COLS.COMMENT] || '');

  // Pre-flight keyword scan so nothing slips past the LLM
  const highRiskKeywords = _getHighRiskKeywords();
  const triggeredKeyword = highRiskKeywords.find(kw => kw && comment.includes(kw));

  const systemPrompt = `你是一個專業的客服評論分析 AI，請分析 Google 評論，以純 JSON 回覆，不加 markdown。

ai_category 選項（擇一）：
  positive_feedback, service_complaint, food_safety, product_complaint,
  environment_complaint, staff_complaint, pricing_issue, wait_time,
  general_complaint, no_comment, other

ai_risk_level 規則：
  high   → 食安/食物中毒、醫療傷害、法律訴訟/媒體威脅、個人資料、人身攻擊、不實指控
  medium → 服務/商品/環境/人員抱怨，需改善但非緊急
  low    → 正面評論、一般建議、純星等無留言

ai_summary → 30 字以內繁體中文摘要

回覆格式（只回這個 JSON，不加任何說明）：
{"ai_category":"...","ai_risk_level":"low|medium|high","ai_summary":"..."}`;

  const userPrompt =
    `星等：${reviewRowData[REVIEWS_COLS.RATING]} 星\n` +
    `評論者：${reviewRowData[REVIEWS_COLS.REVIEWER_NAME]}\n` +
    `內容：${comment || '（無文字評論）'}`;

  const raw    = _callOpenAI(apiKey, systemPrompt, userPrompt, 300);
  const parsed = _parseJson(raw, '分類');

  // Keyword override — never downgrade risk if a known keyword was detected
  if (triggeredKeyword && parsed.ai_risk_level !== 'high') {
    parsed.ai_risk_level = 'high';
    parsed.ai_summary    = `[高風險:${triggeredKeyword}] ${parsed.ai_summary}`;
  }

  return parsed;
}

// ---------------------------------------------------------------------------
// generateReplyDraft(reviewId)
//   Reads the review row, calls OpenAI to generate a draft,
//   writes ai_reply_draft and updates status on the sheet.
// ---------------------------------------------------------------------------

function generateReplyDraft(reviewId) {
  const { sheet, rowIndex, rowData } = _getReviewRowByIdOrThrow(reviewId);

  if (_isMockEnabled()) {
    sheet.getRange(rowIndex, REVIEWS_COLS.AI_REPLY_DRAFT + 1).setValue(MOCK_DRAFT);
    sheet.getRange(rowIndex, REVIEWS_COLS.STATUS + 1).setValue('ai_drafted');
    logAction('GENERATE_DRAFT', rowData[REVIEWS_COLS.STORE_ID], reviewId, 'success',
      '[MOCK] 草稿完成');
    return MOCK_DRAFT;
  }

  const apiKey       = _getApiKey();
  const storeId      = rowData[REVIEWS_COLS.STORE_ID];
  const store        = _getStoreById(storeId);
  const brandTone    = store ? String(store[STORES_COLS.BRAND_TONE])    : '親切、專業、簡潔';
  const brandName    = rowData[REVIEWS_COLS.BRAND_NAME];
  const locationName = rowData[REVIEWS_COLS.LOCATION_NAME];
  const rating       = rowData[REVIEWS_COLS.RATING];
  const comment      = String(rowData[REVIEWS_COLS.COMMENT] || '');
  const aiCategory   = rowData[REVIEWS_COLS.AI_CATEGORY]   || '未分類';
  const riskLevel    = rowData[REVIEWS_COLS.AI_RISK_LEVEL]  || 'low';
  const reviewerName = rowData[REVIEWS_COLS.REVIEWER_NAME]  || '客人';
  const maxLen       = getSettingValue('MAX_REPLY_LENGTH')  || '200';
  const isHighRisk   = riskLevel === 'high';

  const highRiskInstruction = isHighRisk
    ? `\n【高風險模式】此評論風險等級 high，請：
  - 僅產生保守、簡短的回覆（80 字以內）
  - 表示已收到意見並轉交相關部門
  - 邀請透過官方管道聯繫
  - 絕不承認任何問題或責任
  - 絕不做出任何承諾`
    : '';

  const systemPrompt =
    `你是代表「${brandName} ${locationName}」回覆 Google 評論的客服專員。

品牌語氣：${brandTone}

【強制規則，違反任何一條視為無效回覆】
1. 全文使用繁體中文
2. 語氣誠懇、禮貌、簡短（${maxLen} 字以內）
3. 以「您」稱呼評論者，不使用對方名字
4. 不可承認法律責任或任何過失
5. 不可承諾退款、賠償或折扣
6. 不可指責、質疑或反問評論者
7. 不可透露內部懲處、人事或調查細節
8. 不可編造或假設未確認的事實
9. 不可使用 emoji、表情符號或特殊符號
10. 結尾固定為「${brandName} ${locationName}」
${highRiskInstruction}

只輸出回覆正文，不加任何說明或標題。`;

  const userPrompt =
    `星等：${rating} 星\n` +
    `評論者：${reviewerName}\n` +
    `AI 分類：${aiCategory}\n` +
    `風險等級：${riskLevel}\n` +
    `評論內容：${comment || '（無文字評論，純星等評分）'}`;

  const draft = _callOpenAI(apiKey, systemPrompt, userPrompt, 600);

  // Write back to sheet
  sheet.getRange(rowIndex, REVIEWS_COLS.AI_REPLY_DRAFT + 1).setValue(draft);
  sheet.getRange(rowIndex, REVIEWS_COLS.STATUS + 1)
    .setValue(isHighRisk ? 'manual_review' : 'ai_drafted');

  if (isHighRisk) {
    const existingNote = sheet.getRange(rowIndex, REVIEWS_COLS.NOTE + 1).getValue();
    sheet.getRange(rowIndex, REVIEWS_COLS.NOTE + 1).setValue(
      (existingNote ? existingNote + '\n' : '') +
      '[系統] 高風險評論 — 需人工審核後才可發佈'
    );
  }

  logAction('GENERATE_DRAFT', storeId, reviewId, 'success',
    `草稿完成，風險: ${riskLevel}`);
  return draft;
}

// ---------------------------------------------------------------------------
// classifyAndGenerateDraft(reviewId)  — convenience wrapper
// ---------------------------------------------------------------------------

function classifyAndGenerateDraft(reviewId) {
  const { sheet, rowIndex, rowData } = _getReviewRowByIdOrThrow(reviewId);

  // Step 1: classify
  const result = classifyReviewWithAI(rowData);
  sheet.getRange(rowIndex, REVIEWS_COLS.AI_CATEGORY + 1).setValue(result.ai_category);
  sheet.getRange(rowIndex, REVIEWS_COLS.AI_RISK_LEVEL + 1).setValue(result.ai_risk_level);
  sheet.getRange(rowIndex, REVIEWS_COLS.AI_SUMMARY + 1).setValue(result.ai_summary);

  // Step 2: generate draft (reads fresh row data from the sheet)
  generateReplyDraft(reviewId);

  logAction('CLASSIFY_AND_DRAFT', rowData[REVIEWS_COLS.STORE_ID], reviewId, 'success',
    `${result.ai_category} / ${result.ai_risk_level}`);
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function _getApiKey() {
  const key = getSettingValue('OPENAI_API_KEY') || CONFIG.OPENAI_API_KEY;
  if (!key || key.startsWith('TODO') || key.startsWith('sk-your')) {
    throw new Error(
      'OpenAI API Key 未設定。\n請在 Settings 工作表填入 OPENAI_API_KEY。'
    );
  }
  return key;
}

function _getHighRiskKeywords() {
  const raw = getSettingValue('HIGH_RISK_KEYWORDS') ||
    '食安,中毒,受傷,法律,告,律師,媒體,記者,個資,不實';
  return raw.split(',').map(k => k.trim()).filter(Boolean);
}

function _callOpenAI(apiKey, systemPrompt, userPrompt, maxTokens) {
  const model = getSettingValue('OPENAI_MODEL') || CONFIG.OPENAI_MODEL;

  const response = UrlFetchApp.fetch(CONFIG.OPENAI_API_URL, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    payload: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt   },
      ],
      max_tokens:  maxTokens,
      temperature: 0.3,
    }),
    muteHttpExceptions: true,
  });

  const statusCode = response.getResponseCode();
  if (statusCode !== 200) {
    throw new Error(
      `OpenAI API 錯誤 (HTTP ${statusCode}): ${response.getContentText().substring(0, 300)}`
    );
  }

  return JSON.parse(response.getContentText()).choices[0].message.content.trim();
}

function _parseJson(raw, label) {
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    throw new Error(`AI ${label}結果 JSON 解析失敗：${cleaned.substring(0, 120)}`);
  }
}
