import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import type { CreateClientBody } from '@/lib/types'

export async function GET() {
  try {
    const clients = await prisma.client.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { searchRuns: true } } },
    })
    return NextResponse.json(clients)
  } catch (err) {
    return NextResponse.json({ error: 'Failed to fetch clients' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body: CreateClientBody = await req.json()

    if (!body.name?.trim() || !body.primaryDomain?.trim()) {
      return NextResponse.json({ error: 'name and primaryDomain are required' }, { status: 400 })
    }

    const client = await prisma.client.create({
      data: {
        name: body.name.trim(),
        primaryDomain: body.primaryDomain.trim(),
        allowedDomains: JSON.stringify(body.allowedDomains ?? []),
        note: body.note?.trim() ?? null,
      },
    })

    return NextResponse.json(client, { status: 201 })
  } catch (err) {
    return NextResponse.json({ error: 'Failed to create client' }, { status: 500 })
  }
}
