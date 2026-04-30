/**
 * Domain matcher: decides whether a search result belongs to a client.
 *
 * Rules:
 * - Compares result domain against client primaryDomain + allowedDomains
 * - Normalises domains (strip www. prefix, lowercase)
 * - Never considers ad results as a client match
 */

import type { ParsedResult, MatchedResult } from './types'

function normaliseDomain(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .trim()
}

function domainsMatch(resultDomain: string, clientDomain: string): boolean {
  const r = normaliseDomain(resultDomain)
  const c = normaliseDomain(clientDomain)
  // exact match or subdomain match (result is a subdomain of client)
  return r === c || r.endsWith(`.${c}`)
}

export function isClientMatch(
  result: ParsedResult,
  primaryDomain: string,
  allowedDomains: string[],
): boolean {
  if (result.isAd) return false

  const allDomains = [primaryDomain, ...allowedDomains].filter(Boolean)
  return allDomains.some((d) => domainsMatch(result.domain, d))
}

export function applyClientMatching(
  results: ParsedResult[],
  primaryDomain: string,
  allowedDomains: string[],
): MatchedResult[] {
  return results.map((r) => ({
    ...r,
    isClientMatch: isClientMatch(r, primaryDomain, allowedDomains),
  }))
}

export function findFirstMatchRank(results: MatchedResult[]): number | null {
  const match = results
    .filter((r) => r.isClientMatch)
    .sort((a, b) => a.rank - b.rank)[0]
  return match ? match.rank : null
}
