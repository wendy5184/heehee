/**
 * Yahoo Taiwan SERP parser.
 *
 * Targets: https://tw.search.yahoo.com/search?p={keyword}
 * Runs inside page.evaluate() (browser context).
 */

import type { ParsedResult } from '../types'

export function parseYahooResults(): ParsedResult[] {
  const results: ParsedResult[] = []

  function isAdElement(el: Element): boolean {
    if (el.closest('.dd.ads-wrap')) return true
    if (el.closest('[data-ad]')) return true
    if (el.closest('.sponsored')) return true
    // Yahoo labels ads with "贊助" or "Sponsored" text in a dedicated badge
    const badge = el.querySelector('.sponsored-label, .ad-label, [class*="sponsor"]')
    if (badge) return true
    const allText = el.querySelector('.fc-sponsored')
    if (allText) return true
    return false
  }

  function extractDomain(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, '')
    } catch {
      return url
    }
  }

  // Yahoo Taiwan uses .algo for each organic result block
  const algos = Array.from(document.querySelectorAll('.algo, li.Sr'))
  let organicRank = 0

  for (const el of algos) {
    const titleEl = el.querySelector('h3 a, h3.title a, .compTitle a') as HTMLAnchorElement | null
    if (!titleEl) continue

    const url = titleEl.href || titleEl.getAttribute('href') || ''
    if (!url.startsWith('http')) continue

    const isAd = isAdElement(el)
    if (isAd) {
      results.push({
        rank: 0,
        title: titleEl.textContent?.trim() || '',
        url,
        domain: extractDomain(url),
        resultType: 'ad',
        isAd: true,
        rawText: el.textContent?.trim().slice(0, 500) || '',
      })
      continue
    }

    organicRank++
    if (organicRank > 10) break

    results.push({
      rank: organicRank,
      title: titleEl.textContent?.trim() || '',
      url,
      domain: extractDomain(url),
      resultType: 'organic',
      isAd: false,
      rawText: el.textContent?.trim().slice(0, 500) || '',
    })
  }

  return results
}

export const yahooParserScript = `(${parseYahooResults.toString()})()`
