/**
 * AI Monitor — Phase 2 placeholder.
 *
 * This module is reserved for monitoring client mentions in AI platform responses.
 * Platforms planned: ChatGPT, Gemini, Perplexity, Google AI Overview, Google AI Mode.
 *
 * AI platform monitoring is fundamentally different from SERP rank tracking:
 * - There is no "rank" — the AI either mentions the client or does not
 * - Responses are generative and non-deterministic
 * - Some platforms require authentication (not automatable without ToS risk)
 * - Rate limits and detection are more aggressive than search engines
 *
 * Implementation strategy (Phase 2):
 * 1. ChatGPT / Gemini / Perplexity: use official APIs where available
 * 2. Google AI Overview: scrape SERP + detect AI Overview block (semi-automated)
 * 3. Google AI Mode: requires logged-in session, mark as manual/semi-auto
 */

import type { AiMonitorResult, AiPlatform } from '../types'

export async function monitorAiPlatform(
  _platform: AiPlatform,
  _query: string,
  _clientDomains: string[],
): Promise<AiMonitorResult> {
  throw new Error(
    `AI platform monitoring is not yet implemented. ` +
    `Platform: ${_platform}. This feature is planned for Phase 2.`,
  )
}
