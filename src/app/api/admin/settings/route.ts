import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

const DEFAULTS: Record<string, string> = {
  site_title: 'MMSVault',
  site_tagline: 'Trending Adult Media Directory',
  site_description: 'MMSVault – the premier 18+ adult media directory. Browse trending and latest viral content.',
  site_url: 'https://mmsvault.site',
  contact_email: 'contact@mmsvault.com',
  dmca_email: 'dmca@mmsvault.com',
  posts_per_page: '24',
  hero_title: 'MMSVault',
  hero_subtitle: 'Discover the hottest trending viral content. Updated daily.',
  maintenance_mode: 'false',
};

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const rows = await prisma.siteSetting.findMany();
  const settings: Record<string, string> = { ...DEFAULTS };
  for (const row of rows) settings[row.key] = row.value;
  return NextResponse.json({ settings });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { settings } = await req.json() as { settings: Record<string, string> };
  if (!settings || typeof settings !== 'object') return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  for (const [key, value] of Object.entries(settings)) {
    if (!(key in DEFAULTS)) continue;
    await prisma.siteSetting.upsert({
      where: { key },
      update: { value: String(value) },
      create: { key, value: String(value) },
    });
  }
  await prisma.adminActivityLog.create({
    data: { adminId: session.adminId, action: 'UPDATE_SETTINGS', details: `Updated ${Object.keys(settings).length} settings` },
  });
  return NextResponse.json({ success: true });
}
