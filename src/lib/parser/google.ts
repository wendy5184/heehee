/**
 * Google SERP parser.
 *
 * Runs inside a Playwright page.evaluate() call (browser context).
 * Returns organic results only (ads are excluded from the organic list,
 * but kept as isAd=true entries for reference).
 *
 * Selectors are centralised here so they are easy to update when Google
 * changes its HTML structure.
 */

import type { ParsedResult } from '../types'

/** Called inside page.evaluate() — no Node.js APIs available. */
export function parseGoogleResults(): ParsedResult[] {
  const results: ParsedResult[] = []

  // ── Ad detection helpers ───────────────────────────────────────────────────
  function isAdElement(el: Element): boolean {
    const text = el.textContent || ''
    // aria labels
    if (el.closest('[aria-label="Ads"]')) return true
    if (el.closest('[aria-label="廣告"]')) return true
    // data attribute used by Google for sponsored blocks
    if (el.closest('[data-text-ad]')) return true
    // class-based
    if (el.closest('.uEierd')) return true
    if (el.closest('.commercial-unit-desktop-top')) return true
    if (el.closest('.commercial-unit-desktop-rhs')) return true
    // text labels in the element (sponsored / ad badges)
    const sponsoredRegex = /^(Ad|Ads|Sponsored|贊助|廣告)$/i
    const spans = Array.from(el.querySelectorAll('span'))
    for (const span of spans) {
      if (sponsoredRegex.test(span.textContent?.trim() || '')) return true
    }
    return false
  }

  // ── Extract domain from URL ────────────────────────────────────────────────
  function extractDomain(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, '')
    } catch {
      return url
    }
  }

  // ── Resolve Google redirect URLs ──────────────────────────────────────────
  function resolveUrl(raw: string): string {
    if (raw.startsWith('/url?')) {
      const params = new URLSearchParams(raw.slice(5))
      return params.get('q') || params.get('url') || raw
    }
    return raw
  }

  // ── Main results in #rso ──────────────────────────────────────────────────
  const rso = document.querySelector('#rso')
  if (!rso) return results

  // Google wraps each organic result in a div.g (or nested containers)
  // We look for the innermost .g blocks that contain an <h3>
  const candidates = Array.from(rso.querySelectorAll('div.g, div[data-hveid]'))

  // Deduplicate: skip elements that are children of another .g
  const filtered = candidates.filter((el) => {
    const parent = el.parentElement?.closest('div.g, div[data-hveid]')
    return !parent || parent === el
  })

  let organicRank = 0

  for (const el of filtered) {
    const h3 = el.querySelector('h3')
    if (!h3) continue

    const linkEl = el.querySelector('a[href]') as HTMLAnchorElement | null
    if (!linkEl) continue

    const rawHref = linkEl.getAttribute('href') || ''
    if (!rawHref || rawHref === '#') continue

    const url = resolveUrl(rawHref)
    if (!url.startsWith('http')) continue // skip internal Google links

    const isAd = isAdElement(el)
    if (isAd) {
      results.push({
        rank: 0, // ads don't get an organic rank
        title: h3.textContent?.trim() || '',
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
      title: h3.textContent?.trim() || '',
      url,
      domain: extractDomain(url),
      resultType: 'organic',
      isAd: false,
      rawText: el.textContent?.trim().slice(0, 500) || '',
    })
  }

  return results
}

/** Serialisable version to pass to page.evaluate (must be self-contained). */
export const googleParserScript = `(${parseGoogleResults.toString()})()`
