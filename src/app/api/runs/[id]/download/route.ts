/**
 * File download route.
 * Usage: GET /api/runs/[id]/download?type=screenshot|annotated|csv|json|pdf
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import fs from 'fs'
import path from 'path'

const MIME: Record<string, string> = {
  screenshot: 'image/png',
  annotated: 'image/png',
  csv: 'text/csv; charset=utf-8',
  json: 'application/json',
  pdf: 'application/pdf',
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const type = new URL(req.url).searchParams.get('type') || 'screenshot'

  if (!MIME[type]) {
    return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
  }

  try {
    const run = await prisma.searchRun.findUnique({ where: { id: params.id } })
    if (!run) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    let filePath: string | null = null

    if (type === 'screenshot') filePath = run.screenshotPath
    else if (type === 'annotated') filePath = run.annotatedScreenshotPath
    else if (type === 'csv') filePath = run.csvPath
    else if (type === 'json') filePath = run.rawJsonPath
    else if (type === 'pdf') filePath = run.pdfPath

    if (!filePath || !fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    const buffer = fs.readFileSync(filePath)
    const filename = path.basename(filePath)

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': MIME[type],
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to serve file' }, { status: 500 })
  }
}
