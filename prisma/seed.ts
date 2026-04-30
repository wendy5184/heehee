/**
 * Seed file: creates two sample clients for testing.
 * Run: npm run db:seed
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database…')

  // Clean existing seed data (idempotent)
  await prisma.client.deleteMany({
    where: { name: { in: ['範例客戶 A', '範例客戶 B'] } },
  })

  const clientA = await prisma.client.create({
    data: {
      name: '範例客戶 A',
      primaryDomain: 'example.com',
      allowedDomains: JSON.stringify(['shop.example.com', 'blog.example.com']),
      note: '這是測試用的範例客戶，primaryDomain 設為 example.com',
    },
  })

  const clientB = await prisma.client.create({
    data: {
      name: '範例客戶 B',
      primaryDomain: 'wikipedia.org',
      allowedDomains: JSON.stringify(['en.wikipedia.org', 'zh.wikipedia.org']),
      note: '以 Wikipedia 為測試目標，在大多數關鍵字搜尋中應可命中',
    },
  })

  console.log('✓ Created client A:', clientA.name, '(id:', clientA.id + ')')
  console.log('✓ Created client B:', clientB.name, '(id:', clientB.id + ')')
  console.log('Seed complete.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
