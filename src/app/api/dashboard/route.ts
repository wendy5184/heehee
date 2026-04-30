import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const [totalRuns, todayRuns, totalMatches, todayMatches, recentRuns, clientCount] =
      await Promise.all([
        prisma.searchRun.count(),
        prisma.searchRun.count({ where: { searchedAt: { gte: todayStart } } }),
        prisma.searchRun.count({ where: { hasClientMatch: true } }),
        prisma.searchRun.count({
          where: { hasClientMatch: true, searchedAt: { gte: todayStart } },
        }),
        prisma.searchRun.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { client: { select: { name: true } } },
        }),
        prisma.client.count(),
      ])

    return NextResponse.json({
      totalRuns,
      todayRuns,
      totalMatches,
      todayMatches,
      clientCount,
      recentRuns,
    })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 })
  }
}
