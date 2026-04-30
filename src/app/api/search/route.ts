/**
 * POST /api/search
 *
 * Orchestrates the full search-rank workflow:
 * 1. Validate request
 * 2. Create SearchRun records
 * 3. Scrape Google / Yahoo with Playwright
 * 4. Apply client domain matching
 * 5. Save results to DB
 * 6. Take + annotate screenshots
 * 7. Generate CSV / JSON / PDF reports
 * 8. Upload to Google Drive (if configured)
 * 9. Update SearchRun with paths and status
 * 10. Return summary
 *
 * Runs synchronously per keyword×platform — suitable for MVP.
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { scrape } from '@/lib/scraper'
import { saveScreenshot } from '@/lib/screenshot'
import { annotateScreenshot } from '@/lib/annotate'
import { applyClientMatching, findFirstMatchRank } from '@/lib/matcher'
import { generateCsv, generateJson, generatePdf } from '@/lib/report'
import { uploadToDrive } from '@/lib/drive'
import type { Platform, SearchRequestBody, ReportData } from '@/lib/types'

export async function POST(req: NextRequest) {
  let body: SearchRequestBody

  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { clientId, keywords, platforms } = body

  if (!clientId || !keywords?.length || !platforms?.length) {
    return NextResponse.json(
      { error: 'clientId, keywords, and platforms are required' },
      { status: 400 },
    )
  }

  const validPlatforms = platforms.filter((p): p is Platform =>
    p === 'google' || p === 'yahoo',
  )
  if (!validPlatforms.length) {
    return NextResponse.json({ error: 'platforms must include "google" or "yahoo"' }, { status: 400 })
  }

  const client = await prisma.client.findUnique({ where: { id: clientId } })
  if (!client) {
    return NextResponse.json({ error: 'Client not found' }, { status: 404 })
  }

  const allowedDomains: string[] = JSON.parse(client.allowedDomains || '[]')
  const runSummaries: object[] = []

  for (const keyword of keywords) {
    for (const platform of validPlatforms) {
      // Create run record
      const run = await prisma.searchRun.create({
        data: {
          clientId,
          keyword,
          platform,
          status: 'running',
        },
      })

      try {
        // ── 1. Scrape ──────────────────────────────────────────────────────
        const scraped = await scrape(keyword, platform)

        // ── 2. Match ───────────────────────────────────────────────────────
        const matchedResults = applyClientMatching(
          scraped.results,
          client.primaryDomain,
          allowedDomains,
        )

        const hasClientMatch = matchedResults.some((r) => r.isClientMatch)
        const firstMatchRank = findFirstMatchRank(matchedResults)
        const matchRanks = matchedResults
          .filter((r) => r.isClientMatch)
          .map((r) => r.rank)

        // ── 3. Save results to DB ──────────────────────────────────────────
        if (matchedResults.length > 0) {
          await prisma.searchResult.createMany({
            data: matchedResults.map((r) => ({
              runId: run.id,
              rank: r.rank,
              title: r.title,
              url: r.url,
              domain: r.domain,
              resultType: r.resultType,
              isAd: r.isAd,
              isClientMatch: r.isClientMatch,
              rawText: r.rawText ?? null,
            })),
          })
        }

        // ── 4. Screenshot ──────────────────────────────────────────────────
        const screenshotPath = saveScreenshot(scraped.screenshotBuffer, run.id, 'raw')

        let annotatedScreenshotPath: string | null = null
        if (hasClientMatch) {
          // Re-scrape to get bounding boxes of matched elements
          const scraped2 = await scrape(keyword, platform, matchRanks)
          const annotatedBuffer = await annotateScreenshot(
            scraped2.screenshotBuffer,
            scraped2.matchBoundingBoxes,
            keyword,
            platform,
          )
          annotatedScreenshotPath = saveScreenshot(annotatedBuffer, run.id, 'annotated')
        }

        // ── 5. Reports ─────────────────────────────────────────────────────
        const reportData: ReportData = {
          meta: {
            runId: run.id,
            clientName: client.name,
            keyword,
            platform,
            searchedAt: run.searchedAt.toISOString(),
            hasClientMatch,
            firstMatchRank,
            totalResults: matchedResults.filter((r) => !r.isAd).length,
          },
          results: matchedResults,
        }

        const csvPath = generateCsv(reportData, run.id)
        const jsonPath = generateJson(reportData, run.id)
        const pdfPath = await generatePdf(reportData, run.id)

        // ── 6. Google Drive upload ─────────────────────────────────────────
        let driveResult = null
        try {
          driveResult = await uploadToDrive({
            clientName: client.name,
            platform,
            keyword,
            screenshotPath,
            annotatedPath: annotatedScreenshotPath ?? undefined,
            csvPath,
            jsonPath,
            pdfPath,
          })
        } catch {
          // Drive upload is optional — log but don't fail the run
          console.error('[Search] Drive upload failed (non-fatal)')
        }

        // ── 7. Update SearchRun ────────────────────────────────────────────
        const updatedRun = await prisma.searchRun.update({
          where: { id: run.id },
          data: {
            status: 'completed',
            screenshotPath,
            annotatedScreenshotPath,
            rawJsonPath: jsonPath,
            csvPath,
            pdfPath,
            hasClientMatch,
            firstMatchRank,
            driveScreenshotUrl: driveResult?.screenshotUrl ?? null,
            driveReportFolderId: driveResult?.folderId ?? null,
          },
        })

        runSummaries.push({
          id: run.id,
          keyword,
          platform,
          status: 'completed',
          hasClientMatch,
          firstMatchRank,
          resultCount: matchedResults.filter((r) => !r.isAd).length,
        })
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err)
        console.error(`[Search] Run ${run.id} failed:`, errorMessage)

        await prisma.searchRun.update({
          where: { id: run.id },
          data: { status: 'failed', errorMessage },
        })

        runSummaries.push({
          id: run.id,
          keyword,
          platform,
          status: 'failed',
          errorMessage,
        })
      }
    }
  }

  return NextResponse.json({ runs: runSummaries })
}
