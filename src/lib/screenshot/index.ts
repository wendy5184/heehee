/**
 * Screenshot utility: saves Playwright screenshot buffers to disk.
 */

import fs from 'fs'
import path from 'path'

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'screenshots')

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

export function saveScreenshot(
  buffer: Buffer,
  runId: string,
  suffix: 'raw' | 'annotated' = 'raw',
): string {
  ensureDir(STORAGE_DIR)
  const filename = `${runId}_${suffix}.png`
  const filePath = path.join(STORAGE_DIR, filename)
  fs.writeFileSync(filePath, buffer)
  return filePath
}

export function screenshotRelativePath(runId: string, suffix: 'raw' | 'annotated'): string {
  return path.join('storage', 'screenshots', `${runId}_${suffix}.png`)
}
