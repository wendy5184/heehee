/**
 * JSON report generator.
 */

import fs from 'fs'
import path from 'path'
import type { ReportData } from '../types'

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'reports')

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

export function generateJson(data: ReportData, runId: string): string {
  ensureDir(STORAGE_DIR)

  const payload = {
    meta: data.meta,
    results: data.results,
    generatedAt: new Date().toISOString(),
  }

  const filename = `${runId}.json`
  const filePath = path.join(STORAGE_DIR, filename)
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')

  return filePath
}
