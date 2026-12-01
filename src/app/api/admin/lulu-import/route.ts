import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

const LPLAYGO_API_KEY = process.env.LPLAYGO_API_KEY || '';
const LPLAYGO_API = 'https://lplaygo.com/api';

function generateSlug(title: string) {
  return (
    title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim().substring(0, 100) || 'post'
  );
}

async function uniqueSlug(base: string) {
  let slug = base;
  let i = 1;
  while (await prisma.post.findUnique({ where: { slug } })) slug = `${base}-${i++}`;
  return slug;
}

function extractFileCode(raw: string): string {
  try {
    const parts = new URL(raw).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch {
    return raw.trim();
  }
}

function isLuluHost(url: string): boolean {
  try {
    const h = new URL(url).hostname.replace('www.', '');
    return h.includes('luluvdo') || h.includes('lulustream') || h.includes('lplaygo');
  } catch { return false; }
}

function cleanTitle(t: string) {
  return (t || 'Untitled Video')
    .replace(/&#40;/g, '(').replace(/&#41;/g, ')').replace(/&amp;/g, '&').trim();
}

// Fetch single file info (used for URL-based import)
async function fetchFileInfo(fileCode: string): Promise<{ title: string; thumbnail: string; url: string }> {
  const res = await fetch(`${LPLAYGO_API}/file/info?file_code=${fileCode}&key=${LPLAYGO_API_KEY}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 200) throw new Error(data.msg || 'API error');
  const info = Array.isArray(data.result) ? data.result[0] : data.result;
  if (!info) throw new Error('No file info returned');
  const title = cleanTitle(info.file_title || info.title || info.name || '');
  const thumbnail = info.player_img || info.single_img || info.splash_img || info.thumbnail || '';
  if (!thumbnail) throw new Error('No thumbnail in API response');
  return { title, thumbnail, url: `https://lplaygo.com/${fileCode}` };
}

// ── POST ──
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!LPLAYGO_API_KEY) return NextResponse.json({ error: 'LPLAYGO_API_KEY not configured in Vercel environment variables.' }, { status: 500 });

  const body = await req.json();
  const { categoryId, status } = body;
  if (!categoryId) return NextResponse.json({ error: 'Category is required' }, { status: 400 });

  type FileEntry = { file_code: string; title: string; thumbnail: string; link: string };
  type Result = { url: string; success: boolean; title?: string; error?: string };
  const results: Result[] = [];

  // ── MODE 1: Import All ──
  if (body.importAll) {
    const allFiles: FileEntry[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && allFiles.length < 500) {
      const res = await fetch(`${LPLAYGO_API}/file/list?key=${LPLAYGO_API_KEY}&per_page=50&page=${page}`, {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) break;
      const data = await res.json();
      if (data.status !== 200) break;
      const files: FileEntry[] = data.result?.files || [];
      if (!files.length) { hasMore = false; break; }
      allFiles.push(...files);
      hasMore = files.length === 50;
      page++;
    }

    if (!allFiles.length) return NextResponse.json({ error: 'No files found in your account' }, { status: 404 });

    for (const f of allFiles) {
      const url = f.link || `https://lplaygo.com/${f.file_code}`;
      const title = cleanTitle(f.title);
      const thumbnail = f.thumbnail;
      try {
        if (!thumbnail) throw new Error('No thumbnail');
        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({
          data: { title, slug, thumbnailUrl: thumbnail, externalUrl: url, categoryId, isFeatured: false, status: status || 'PUBLISHED', publishedAt: (status || 'PUBLISHED') === 'PUBLISHED' ? new Date() : null, description: null },
        });
        results.push({ url, success: true, title });
      } catch (err: unknown) {
        results.push({ url, success: false, title, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    }
  } else {
    // ── MODE 2: URL list ──
    const urls: string[] = body.urls || [];
    if (!urls.length) return NextResponse.json({ error: 'No URLs provided' }, { status: 400 });
    if (urls.length > 100) return NextResponse.json({ error: 'Max 100 URLs at once' }, { status: 400 });

    const codes = urls.filter(u => isLuluHost(u.trim())).map(u => extractFileCode(u.trim())).filter(Boolean);
    if (!codes.length) return NextResponse.json({ error: 'No valid lplaygo/luluvdo URLs found' }, { status: 400 });

    for (const code of codes) {
      try {
        const { title, thumbnail, url } = await fetchFileInfo(code);
        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({
          data: { title, slug, thumbnailUrl: thumbnail, externalUrl: url, categoryId, isFeatured: false, status: status || 'PUBLISHED', publishedAt: (status || 'PUBLISHED') === 'PUBLISHED' ? new Date() : null, description: null },
        });
        results.push({ url, success: true, title });
      } catch (err: unknown) {
        results.push({ url: `lplaygo.com/${code}`, success: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    }
  }

  const succeeded = results.filter(r => r.success).length;
  if (succeeded > 0) {
    await prisma.adminActivityLog.create({
      data: { adminId: session.adminId, action: 'BULK_CREATE_POSTS', details: `LuluStream import: ${succeeded}/${results.length} posts created` },
    });
  }
  return NextResponse.json({ results, succeeded, failed: results.length - succeeded, total: results.length });
}

// ── GET: check API key status ──
export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!LPLAYGO_API_KEY) return NextResponse.json({ configured: false, error: 'LPLAYGO_API_KEY not set' });

  try {
    const res = await fetch(`${LPLAYGO_API}/account/info?key=${LPLAYGO_API_KEY}`, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (data.status !== 200) return NextResponse.json({ configured: true, valid: false, error: data.msg });

    // Also get file count
    const listRes = await fetch(`${LPLAYGO_API}/file/list?key=${LPLAYGO_API_KEY}&per_page=1&page=1`, { signal: AbortSignal.timeout(8000) });
    const listData = await listRes.json();
    const filesTotal = listData.result?.results_total || 0;

    return NextResponse.json({ configured: true, valid: true, email: data.result?.email, filesTotal });
  } catch {
    return NextResponse.json({ configured: true, valid: false, error: 'Could not reach lplaygo.com API' });
  }
}
