/**
 * PDF report generator using pdf-lib.
 * Produces a simple, readable report for clients.
 */

import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import fs from 'fs'
import path from 'path'
import type { ReportData } from '../types'

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'reports')

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

const BRAND = rgb(0.2, 0.4, 0.8)
const RED = rgb(0.9, 0.2, 0.2)
const GREEN = rgb(0.1, 0.6, 0.3)
const GRAY = rgb(0.5, 0.5, 0.5)
const BLACK = rgb(0, 0, 0)
const WHITE = rgb(1, 1, 1)
const LIGHT_BG = rgb(0.96, 0.97, 1)

export async function generatePdf(data: ReportData, runId: string): Promise<string> {
  ensureDir(STORAGE_DIR)

  const pdfDoc = await PDFDocument.create()
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const PAGE_W = 595
  const PAGE_H = 842
  const MARGIN = 48
  const LINE_H = 20

  let page = pdfDoc.addPage([PAGE_W, PAGE_H])
  let y = PAGE_H - MARGIN

  function checkNewPage(needed = LINE_H): void {
    if (y - needed < MARGIN) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H])
      y = PAGE_H - MARGIN
    }
  }

  function drawText(
    text: string,
    x: number,
    size = 10,
    color = BLACK,
    bold = false,
  ): void {
    checkNewPage()
    page.drawText(text.slice(0, 100), {
      x,
      y,
      size,
      font: bold ? fontBold : font,
      color,
    })
  }

  function drawLine(): void {
    checkNewPage(4)
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.5,
      color: GRAY,
    })
    y -= 8
  }

  // ── Header banner ──────────────────────────────────────────────────────────
  page.drawRectangle({
    x: 0,
    y: PAGE_H - 70,
    width: PAGE_W,
    height: 70,
    color: BRAND,
  })
  page.drawText('Search Rank Tool', {
    x: MARGIN,
    y: PAGE_H - 32,
    size: 20,
    font: fontBold,
    color: WHITE,
  })
  page.drawText('SEO Ranking Report', {
    x: MARGIN,
    y: PAGE_H - 54,
    size: 12,
    font,
    color: rgb(0.8, 0.88, 1),
  })
  y = PAGE_H - 90

  // ── Meta section ───────────────────────────────────────────────────────────
  page.drawRectangle({
    x: MARGIN,
    y: y - 100,
    width: PAGE_W - MARGIN * 2,
    height: 105,
    color: LIGHT_BG,
  })

  const metaLeft = MARGIN + 12
  y -= 14
  drawText('查詢資訊', metaLeft, 12, BRAND, true); y -= LINE_H
  drawText(`客戶名稱：${data.meta.clientName}`, metaLeft, 10); y -= LINE_H
  drawText(`關鍵字：${data.meta.keyword}`, metaLeft, 10); y -= LINE_H
  drawText(`平台：${data.meta.platform.toUpperCase()}`, metaLeft, 10); y -= LINE_H
  drawText(`查詢時間：${data.meta.searchedAt}`, metaLeft, 10); y -= LINE_H

  y -= 12

  // ── Match summary ──────────────────────────────────────────────────────────
  const matchColor = data.meta.hasClientMatch ? GREEN : RED
  const matchText = data.meta.hasClientMatch
    ? `✓ 命中！客戶網站出現在第 ${data.meta.firstMatchRank} 名`
    : '✗ 未命中：前 10 名自然搜尋結果中無客戶網站'

  page.drawRectangle({
    x: MARGIN,
    y: y - 32,
    width: PAGE_W - MARGIN * 2,
    height: 34,
    color: data.meta.hasClientMatch ? rgb(0.9, 1, 0.93) : rgb(1, 0.93, 0.93),
  })
  page.drawText(matchText, {
    x: metaLeft,
    y: y - 20,
    size: 12,
    font: fontBold,
    color: matchColor,
  })
  y -= 50

  drawLine()

  // ── Results table ──────────────────────────────────────────────────────────
  drawText('搜尋結果（前 10 名自然搜尋）', MARGIN, 12, BRAND, true)
  y -= LINE_H + 4

  // Table header
  page.drawRectangle({ x: MARGIN, y: y - LINE_H, width: PAGE_W - MARGIN * 2, height: LINE_H + 4, color: BRAND })
  page.drawText('排名', { x: MARGIN + 4, y: y - LINE_H + 5, size: 9, font: fontBold, color: WHITE })
  page.drawText('標題', { x: MARGIN + 46, y: y - LINE_H + 5, size: 9, font: fontBold, color: WHITE })
  page.drawText('網域', { x: MARGIN + 300, y: y - LINE_H + 5, size: 9, font: fontBold, color: WHITE })
  page.drawText('命中', { x: MARGIN + 460, y: y - LINE_H + 5, size: 9, font: fontBold, color: WHITE })
  y -= LINE_H + 8

  const organicResults = data.results.filter((r) => !r.isAd).slice(0, 10)

  for (const r of organicResults) {
    checkNewPage(LINE_H + 4)

    const rowColor = r.isClientMatch ? rgb(0.92, 1, 0.94) : WHITE
    page.drawRectangle({ x: MARGIN, y: y - LINE_H + 2, width: PAGE_W - MARGIN * 2, height: LINE_H, color: rowColor })

    const rankStr = String(r.rank)
    const titleStr = r.title.slice(0, 44)
    const domainStr = r.domain.slice(0, 28)
    const matchStr = r.isClientMatch ? '★' : ''

    page.drawText(rankStr, { x: MARGIN + 4, y: y - LINE_H + 6, size: 9, font, color: BLACK })
    page.drawText(titleStr, { x: MARGIN + 46, y: y - LINE_H + 6, size: 9, font, color: BLACK })
    page.drawText(domainStr, { x: MARGIN + 300, y: y - LINE_H + 6, size: 9, font, color: GRAY })
    if (r.isClientMatch) {
      page.drawText(matchStr, { x: MARGIN + 464, y: y - LINE_H + 6, size: 12, font: fontBold, color: GREEN })
    }

    y -= LINE_H + 2
  }

  // ── Footer ─────────────────────────────────────────────────────────────────
  const footerY = MARGIN
  for (const p of pdfDoc.getPages()) {
    p.drawText(`Generated by Search Rank Tool — ${new Date().toISOString().slice(0, 10)}`, {
      x: MARGIN,
      y: footerY,
      size: 8,
      font,
      color: GRAY,
    })
  }

  const pdfBytes = await pdfDoc.save()
  const filename = `${runId}.pdf`
  const filePath = path.join(STORAGE_DIR, filename)
  fs.writeFileSync(filePath, pdfBytes)

  return filePath
}
