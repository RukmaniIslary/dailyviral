import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

function short() {
  let r = '';
  for (let i = 0; i < 8; i++) r += CHARS[Math.floor(Math.random() * CHARS.length)];
  return r;
}

async function main() {
  const posts = await prisma.post.findMany({ select: { id: true, shortId: true } });
  let updated = 0;
  for (const p of posts) {
    if (p.shortId.length > 10) {
      let s;
      do { s = short(); } while (await prisma.post.findUnique({ where: { shortId: s } }));
      await prisma.post.update({ where: { id: p.id }, data: { shortId: s } });
      updated++;
      process.stdout.write(`\rUpdated ${updated}...`);
    }
  }
  console.log(`\nDone — ${updated} posts updated.`);
  await prisma.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
