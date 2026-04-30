/**
 * Playwright-based scraper.
 * Searches Google or Yahoo, extracts organic results, captures a screenshot
 * and the bounding boxes of any matched elements.
 *
 * NOTE: This module runs in Node.js (not Edge runtime).
 * API routes that call this must NOT use `export const runtime = 'edge'`.
 */

import { chromium, type Browser, type BrowserContext, type Page } from 'playwright'
import type { ParsedResult, Platform, ScraperOutput } from '../types'
import { googleParserScript } from '../parser/google'
import { yahooParserScript } from '../parser/yahoo'

const SEARCH_URLS: Record<Platform, (kw: string) => string> = {
  google: (kw) =>
    `https://www.google.com/search?q=${encodeURIComponent(kw)}&num=10&hl=zh-TW&gl=tw`,
  yahoo: (kw) =>
    `https://tw.search.yahoo.com/search?p=${encodeURIComponent(kw)}&n=10`,
}

/** Minimal anti-detection browser args */
const BROWSER_ARGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-blink-features=AutomationControlled',
  '--disable-infobars',
]

let sharedBrowser: Browser | null = null

async function getBrowser(): Promise<Browser> {
  if (sharedBrowser && sharedBrowser.isConnected()) return sharedBrowser
  const headless = process.env.PLAYWRIGHT_HEADLESS !== 'false'
  sharedBrowser = await chromium.launch({ headless, args: BROWSER_ARGS })
  return sharedBrowser
}

async function buildContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 900 },
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    extraHTTPHeaders: {
      'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
    },
  })
}

async function waitForResults(page: Page, platform: Platform): Promise<void> {
  if (platform === 'google') {
    await page.waitForSelector('#rso, #search', { timeout: 20_000 })
  } else {
    await page.waitForSelector('.algo, li.Sr, #results', { timeout: 20_000 })
  }
  // extra pause to let JS render
  await page.waitForTimeout(1500)
}

/** Get bounding boxes of result elements that match a predicate */
async function getMatchBoundingBoxes(
  page: Page,
  platform: Platform,
  matchRanks: number[],
): Promise<Array<{ rank: number; x: number; y: number; width: number; height: number }>> {
  if (matchRanks.length === 0) return []

  const boxes: Array<{ rank: number; x: number; y: number; width: number; height: number }> = []

  for (const rank of matchRanks) {
    try {
      // For Google: each organic result block is in div.g
      // We select the nth organic result (ignoring ads)
      let handle
      if (platform === 'google') {
        // Use JavaScript to find the nth organic result
        handle = await page.evaluateHandle((r: number) => {
          const rso = document.querySelector('#rso')
          if (!rso) return null
          const candidates = Array.from(rso.querySelectorAll('div.g, div[data-hveid]'))
          const filtered = candidates.filter((el) => {
            const parent = el.parentElement?.closest('div.g, div[data-hveid]')
            return !parent || parent === el
          })
          let organicRank = 0
          for (const el of filtered) {
            const h3 = el.querySelector('h3')
            if (!h3) continue
            const isAd =
              el.closest('[aria-label="Ads"]') !== null ||
              el.closest('[data-text-ad]') !== null ||
              el.closest('.uEierd') !== null
            if (isAd) continue
            organicRank++
            if (organicRank === r) return el
          }
          return null
        }, rank)
      } else {
        handle = await page.evaluateHandle((r: number) => {
          const algos = Array.from(document.querySelectorAll('.algo, li.Sr'))
          const organic = algos.filter(
            (el) =>
              !el.closest('.dd.ads-wrap') &&
              !el.closest('[data-ad]') &&
              !el.closest('.sponsored'),
          )
          return organic[r - 1] || null
        }, rank)
      }

      if (handle) {
        const element = handle.asElement()
        if (element) {
          const box = await element.boundingBox()
          if (box) {
            boxes.push({ rank, ...box })
          }
        }
        await handle.dispose()
      }
    } catch {
      // bounding box unavailable for this element — skip
    }
  }

  return boxes
}

export async function scrape(
  keyword: string,
  platform: Platform,
  matchRanks: number[] = [],
): Promise<ScraperOutput> {
  const browser = await getBrowser()
  const context = await buildContext(browser)
  const page = await context.newPage()

  // Hide automation signals
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
  })

  const searchUrl = SEARCH_URLS[platform](keyword)

  try {
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    await waitForResults(page, platform)

    const parserScript = platform === 'google' ? googleParserScript : yahooParserScript
    const results = (await page.evaluate(parserScript)) as ParsedResult[]

    const screenshotBuffer = (await page.screenshot({
      fullPage: true,
      type: 'png',
    })) as Buffer

    const pageTitle = await page.title()
    const matchBoundingBoxes = await getMatchBoundingBoxes(page, platform, matchRanks)

    return { results, screenshotBuffer, matchBoundingBoxes, pageTitle, searchUrl }
  } finally {
    await context.close()
  }
}

/** Call this at process exit / server shutdown */
export async function closeBrowser(): Promise<void> {
  if (sharedBrowser) {
    await sharedBrowser.close()
    sharedBrowser = null
  }
}
