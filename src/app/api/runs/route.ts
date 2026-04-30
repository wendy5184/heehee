import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const clientId = searchParams.get('clientId')
    const platform = searchParams.get('platform')
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = parseInt(searchParams.get('limit') || '20', 10)
    const skip = (page - 1) * limit

    const where = {
      ...(clientId ? { clientId } : {}),
      ...(platform ? { platform } : {}),
    }

    const [runs, total] = await Promise.all([
      prisma.searchRun.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { client: { select: { name: true, primaryDomain: true } } },
      }),
      prisma.searchRun.count({ where }),
    ])

    return NextResponse.json({ runs, total, page, limit })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch runs' }, { status: 500 })
  }
}
