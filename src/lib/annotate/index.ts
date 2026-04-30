/**
 * Screenshot annotation using sharp + SVG overlay.
 *
 * Draws a coloured border + rank badge around each matched result element.
 * If bounding boxes are not available (element detection failed), falls back
 * to a text-only banner overlay.
 */

import sharp from 'sharp'
import type { BoundingBox } from '../types'

interface AnnotationBox extends BoundingBox {
  rank: number
}

export async function annotateScreenshot(
  originalBuffer: Buffer,
  matchBoxes: AnnotationBox[],
  keyword: string,
  platform: string,
): Promise<Buffer> {
  const image = sharp(originalBuffer)
  const meta = await image.metadata()
  const W = meta.width ?? 1280
  const H = meta.height ?? 900

  // Build SVG overlay
  let svgContent = ''

  if (matchBoxes.length > 0) {
    // Draw a highlight rectangle + rank badge for each match
    for (const box of matchBoxes) {
      const { x, y, width, height, rank } = box
      const pad = 4
      const rx = Math.max(0, x - pad)
      const ry = Math.max(0, y - pad)
      const rw = width + pad * 2
      const rh = height + pad * 2

      svgContent += `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}"
              fill="none" stroke="#ef4444" stroke-width="3" rx="4"/>
        <rect x="${rx}" y="${ry - 22}" width="60" height="22"
              fill="#ef4444" rx="4"/>
        <text x="${rx + 6}" y="${ry - 6}" font-family="Arial" font-size="14"
              font-weight="bold" fill="white">第 ${rank} 名</text>
      `
    }
  } else {
    // No bounding boxes — add info banner at top
    svgContent += `
      <rect x="0" y="0" width="${W}" height="44" fill="rgba(239,68,68,0.85)"/>
      <text x="16" y="28" font-family="Arial" font-size="16"
            font-weight="bold" fill="white">
        ✓ 客戶網站出現在 ${platform} 搜尋結果（關鍵字：${escapeXml(keyword)}）
      </text>
    `
  }

  // Watermark / footer
  svgContent += `
    <rect x="0" y="${H - 30}" width="${W}" height="30" fill="rgba(0,0,0,0.55)"/>
    <text x="12" y="${H - 10}" font-family="Arial" font-size="12" fill="#d1d5db">
      Search Rank Tool — ${platform.toUpperCase()} — ${escapeXml(keyword)}
    </text>
  `

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svgContent}</svg>`

  const annotated = await sharp(originalBuffer)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .png()
    .toBuffer()

  return annotated
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
