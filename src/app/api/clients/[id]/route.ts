import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import type { CreateClientBody } from '@/lib/types'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const client = await prisma.client.findUnique({
      where: { id: params.id },
      include: {
        searchRuns: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    })
    if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(client)
  } catch {
    return NextResponse.json({ error: 'Failed to fetch client' }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const body: Partial<CreateClientBody> = await req.json()

    const client = await prisma.client.update({
      where: { id: params.id },
      data: {
        ...(body.name && { name: body.name.trim() }),
        ...(body.primaryDomain && { primaryDomain: body.primaryDomain.trim() }),
        ...(body.allowedDomains !== undefined && {
          allowedDomains: JSON.stringify(body.allowedDomains),
        }),
        ...(body.note !== undefined && { note: body.note?.trim() ?? null }),
      },
    })

    return NextResponse.json(client)
  } catch {
    return NextResponse.json({ error: 'Failed to update client' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    await prisma.client.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete client' }, { status: 500 })
  }
}
