import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const run = await prisma.searchRun.findUnique({
      where: { id: params.id },
      include: {
        client: true,
        results: { orderBy: { rank: 'asc' } },
      },
    })
    if (!run) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(run)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch run' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    await prisma.searchRun.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete run' }, { status: 500 })
  }
}
