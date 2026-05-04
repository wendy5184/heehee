// =============================================
// Config.gs — Constants & column indices
// =============================================

// TODO: Fill CONFIG values here OR override them in the Settings sheet (preferred).
const CONFIG = {
  // TODO: Paste your OpenAI API key, or leave as-is and set OPENAI_API_KEY in Settings sheet
  OPENAI_API_KEY: 'TODO: sk-your-openai-api-key-here',
  OPENAI_MODEL:   'gpt-4o',
  OPENAI_API_URL: 'https://api.openai.com/v1/chat/completions',

  // Google Business Profile API base URLs
  // TODO: Enable "My Business Reviews API" and "My Business Account Management API"
  //       in Google Cloud Console (APIs & Services → Library).
  //       Then run the script once and complete the OAuth consent flow.
  GBP_REVIEWS_BASE_URL:  'https://mybusinessreviews.googleapis.com/v1',
  GBP_ACCOUNTS_BASE_URL: 'https://mybusinessaccountmanagement.googleapis.com/v1',

  // Sheet names (do not change unless you also rename the sheets)
  SHEET_STORES:    'Stores',
  SHEET_REVIEWS:   'Reviews',
  SHEET_TEMPLATES: 'ReplyTemplates',
  SHEET_SETTINGS:  'Settings',
  SHEET_LOGS:      'Logs',

  // Behaviour
  MAX_REVIEWS_PER_FETCH: 50,   // max per API call (GBP limit: 50)
  AUTO_REPLY_DELAY_MS:   2000, // ms between API calls to avoid rate-limiting
};

// ---------------------------------------------------------------------------
// Column indices (0-based) — must match the header row created by Setup.gs
// ---------------------------------------------------------------------------

const STORES_COLS = {
  STORE_ID:           0,
  BRAND_NAME:         1,
  LOCATION_NAME:      2,
  GOOGLE_ACCOUNT_ID:  3,
  GOOGLE_LOCATION_ID: 4,
  MANAGER_EMAIL:      5,
  CC_EMAIL:           6,
  AUTO_REPLY_ENABLED: 7,
  BRAND_TONE:         8,
  ACTIVE:             9,
};

const REVIEWS_COLS = {
  REVIEW_ID:      0,
  STORE_ID:       1,
  BRAND_NAME:     2,
  LOCATION_NAME:  3,
  REVIEWER_NAME:  4,
  RATING:         5,
  COMMENT:        6,
  CREATE_TIME:    7,
  UPDATE_TIME:    8,
  AI_CATEGORY:    9,
  AI_RISK_LEVEL:  10,
  AI_SUMMARY:     11,
  AI_REPLY_DRAFT: 12,
  FINAL_REPLY:    13,
  STATUS:         14,
  ASSIGNED_TO:    15,
  REPLIED_AT:     16,
  NOTE:           17,
};

const TEMPLATES_COLS = {
  CATEGORY:         0,
  RISK_LEVEL:       1,
  TEMPLATE_NAME:    2,
  TEMPLATE_CONTENT: 3,
  ACTIVE:           4,
};

const SETTINGS_COLS = { KEY: 0, VALUE: 1, NOTE: 2 };

const LOGS_COLS = {
  TIMESTAMP: 0,
  ACTION:    1,
  STORE_ID:  2,
  REVIEW_ID: 3,
  STATUS:    4,
  MESSAGE:   5,
};
