/**
 * CSV report generator.
 * Output: UTF-8 with BOM (so Excel opens without garbled characters).
 */

import fs from 'fs'
import path from 'path'
import type { ReportData } from '../types'

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'reports')

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function escapeCsv(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function generateCsv(data: ReportData, runId: string): string {
  ensureDir(STORAGE_DIR)

  const rows: string[][] = []

  // Header row
  rows.push(['排名', '標題', '網址', '網域', '類型', '是否廣告', '是否命中客戶', '原始文字'])

  for (const r of data.results) {
    rows.push([
      String(r.rank || ''),
      r.title,
      r.url,
      r.domain,
      r.resultType,
      r.isAd ? '是' : '否',
      r.isClientMatch ? '是' : '否',
      r.rawText || '',
    ])
  }

  // Meta section after results
  rows.push([])
  rows.push(['--- 查詢資訊 ---'])
  rows.push(['客戶', data.meta.clientName])
  rows.push(['關鍵字', data.meta.keyword])
  rows.push(['平台', data.meta.platform.toUpperCase()])
  rows.push(['查詢時間', data.meta.searchedAt])
  rows.push(['是否命中', data.meta.hasClientMatch ? '是' : '否'])
  rows.push(['最高排名', data.meta.firstMatchRank != null ? String(data.meta.firstMatchRank) : '未命中'])

  const csvBody = rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')

  // UTF-8 BOM
  const BOM = '﻿'
  const content = BOM + csvBody

  const filename = `${runId}.csv`
  const filePath = path.join(STORAGE_DIR, filename)
  fs.writeFileSync(filePath, content, 'utf8')

  return filePath
}
