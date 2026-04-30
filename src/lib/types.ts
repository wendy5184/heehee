// ─── Core domain types ───────────────────────────────────────────────────────

export type Platform = 'google' | 'yahoo'
export type RunStatus = 'pending' | 'running' | 'completed' | 'failed'
export type ResultType = 'organic' | 'ad' | 'featured'

export interface ParsedResult {
  rank: number
  title: string
  url: string
  domain: string
  resultType: ResultType
  isAd: boolean
  rawText?: string
}

export interface MatchedResult extends ParsedResult {
  isClientMatch: boolean
}

export interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

export interface ScraperOutput {
  results: ParsedResult[]
  screenshotBuffer: Buffer
  matchBoundingBoxes: Array<BoundingBox & { rank: number }>
  pageTitle: string
  searchUrl: string
}

// ─── Report types ─────────────────────────────────────────────────────────────

export interface ReportMeta {
  runId: string
  clientName: string
  keyword: string
  platform: Platform
  searchedAt: string
  hasClientMatch: boolean
  firstMatchRank: number | null
  totalResults: number
}

export interface ReportData {
  meta: ReportMeta
  results: MatchedResult[]
}

// ─── API request/response types ───────────────────────────────────────────────

export interface CreateClientBody {
  name: string
  primaryDomain: string
  allowedDomains?: string[]
  note?: string
}

export interface SearchRequestBody {
  clientId: string
  keywords: string[]
  platforms: Platform[]
}

export interface SearchRunSummary {
  id: string
  keyword: string
  platform: Platform
  status: RunStatus
  hasClientMatch: boolean
  firstMatchRank: number | null
  screenshotPath: string | null
  annotatedScreenshotPath: string | null
  csvPath: string | null
  jsonPath: string | null
  pdfPath: string | null
  errorMessage: string | null
  searchedAt: string
}

// ─── Phase 2 placeholder: AI Monitor types ───────────────────────────────────
// These are reserved for future GPT / Gemini / Perplexity / AI Overview monitoring.
// Do NOT mix with SERP organic ranking logic.

export type AiPlatform =
  | 'chatgpt'
  | 'gemini'
  | 'perplexity'
  | 'google_ai_overview'
  | 'google_ai_mode'

export interface AiMonitorResult {
  platform: AiPlatform
  query: string
  isMentioned: boolean
  mentionContext?: string
  rawResponse?: string
  capturedAt: string
}
