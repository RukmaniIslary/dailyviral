import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

const ST_LOGIN = process.env.STREAMTAPE_LOGIN || '';
const ST_KEY   = process.env.STREAMTAPE_KEY   || '';
const ST_API   = 'https://api.streamtape.com';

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

function extractFileId(raw: string): string {
  try {
    const u = new URL(raw);
    const parts = u.pathname.split('/').filter(Boolean);
    // Format: /v/SHORTID  or /e/SHORTID
    // The short ID is alphanumeric, typically 15-20 chars, no hyphens
    // Skip the verb segment (v, e, d) and take the actual ID
    if (parts.length >= 2 && (parts[0] === 'v' || parts[0] === 'e' || parts[0] === 'd')) {
      const id = parts[1];
      // Short IDs are alphanumeric only — if it has hyphens it's a title slug, not an ID
      if (/^[a-zA-Z0-9]+$/.test(id)) return id;
    }
    // Single segment
    if (parts.length === 1 && /^[a-zA-Z0-9]+$/.test(parts[0])) return parts[0];
    // Last resort: find any alphanumeric-only segment that looks like an ID (10+ chars)
    for (const part of parts.reverse()) {
      if (/^[a-zA-Z0-9]{10,}$/.test(part)) return part;
    }
    return '';
  } catch {
    // Maybe it's just the ID directly
    if (/^[a-zA-Z0-9]{10,}$/.test(raw.trim())) return raw.trim();
    return '';
  }
}

function isStreamtapeHost(url: string): boolean {
  try {
    const h = new URL(url).hostname.replace('www.', '');
    return h.includes('streamtape');
  } catch { return false; }
}

// Streamtape thumbnail — fetch from embed page og:image
async function fetchSTThumbnail(fileId: string): Promise<string> {
  try {
    const res = await fetch(`https://streamtape.com/e/${fileId}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return '';
    const html = await res.text();
    const match =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    return match?.[1]?.trim() || '';
  } catch {
    return '';
  }
}

// Fetch file info from Streamtape API + thumbnail from embed page
async function fetchSTFileInfo(fileId: string): Promise<{ title: string; thumbnail: string; url: string }> {
  const url = `https://streamtape.com/v/${fileId}`;

  // Fetch title from API
  const res = await fetch(
    `${ST_API}/file/info?file=${fileId}&login=${ST_LOGIN}&key=${ST_KEY}`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 200) throw new Error(data.msg || 'API error');

  const info = data.result?.[fileId] || Object.values(data.result || {})[0] as { name?: string; status?: number };
  if (!info) throw new Error('File not found');
  if ((info as { status?: number }).status === 404) throw new Error('File not found or deleted');

  const rawName = (info as { name?: string }).name || '';
  // Strip file extension and convert hyphens/underscores to spaces for display
  const title = rawName
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'Untitled Video';

  // Fetch thumbnail from embed page
  const thumbnail = await fetchSTThumbnail(fileId);
  if (!thumbnail) throw new Error('Could not fetch thumbnail from Streamtape embed page');

  return { title, thumbnail, url };
}

// ── POST ──
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!ST_LOGIN || !ST_KEY) {
    return NextResponse.json({ error: 'STREAMTAPE_LOGIN and STREAMTAPE_KEY not configured in Vercel environment variables.' }, { status: 500 });
  }

  const body = await req.json();
  const { categoryId, status } = body;
  if (!categoryId) return NextResponse.json({ error: 'Category is required' }, { status: 400 });

  type Result = { url: string; success: boolean; title?: string; error?: string };
  const results: Result[] = [];

  // ── MODE 1: Import All from account ──
  if (body.importAll) {
    const res = await fetch(`${ST_API}/file/listfolder?login=${ST_LOGIN}&key=${ST_KEY}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return NextResponse.json({ error: `Streamtape API error: HTTP ${res.status}` }, { status: 500 });
    const data = await res.json();

    // Debug mode — return raw API response to diagnose field names
    if (body.debug) return NextResponse.json({ raw: data });

    if (data.status !== 200) return NextResponse.json({ error: data.msg || 'Could not list files' }, { status: 500 });

    const files: Array<{ linkid: string; name: string; id?: string }> = data.result?.files || [];
    if (!files.length) return NextResponse.json({ error: 'No files found in your Streamtape account' }, { status: 404 });

    for (const f of files) {
      const fileId = f.linkid || f.id || '';
      if (!fileId || !/^[a-zA-Z0-9]+$/.test(fileId)) {
        results.push({ url: f.name || 'unknown', success: false, error: `Invalid file ID: "${fileId}"` });
        continue;
      }
      const title = (f.name || 'Untitled Video')
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      const thumbnail = await fetchSTThumbnail(fileId);
      const url = `https://streamtape.com/v/${fileId}`;

      try {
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

    const fileIds = urls
      .filter(u => isStreamtapeHost(u.trim()))
      .map(u => extractFileId(u.trim()))
      .filter(Boolean);

    if (!fileIds.length) return NextResponse.json({ error: 'No valid streamtape.com URLs found' }, { status: 400 });

    for (const fileId of fileIds) {
      try {
        const { title, thumbnail, url } = await fetchSTFileInfo(fileId);
        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({
          data: { title, slug, thumbnailUrl: thumbnail, externalUrl: url, categoryId, isFeatured: false, status: status || 'PUBLISHED', publishedAt: (status || 'PUBLISHED') === 'PUBLISHED' ? new Date() : null, description: null },
        });
        results.push({ url, success: true, title });
      } catch (err: unknown) {
        results.push({ url: `streamtape.com/v/${fileId}`, success: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    }
  }

  const succeeded = results.filter(r => r.success).length;
  if (succeeded > 0) {
    await prisma.adminActivityLog.create({
      data: { adminId: session.adminId, action: 'BULK_CREATE_POSTS', details: `Streamtape import: ${succeeded}/${results.length} posts created` },
    });
  }
  return NextResponse.json({ results, succeeded, failed: results.length - succeeded, total: results.length });
}

// ── GET: check API key status ──
export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!ST_LOGIN || !ST_KEY) {
    return NextResponse.json({ configured: false, error: 'STREAMTAPE_LOGIN and STREAMTAPE_KEY not set' });
  }

  try {
    const res = await fetch(`${ST_API}/account/info?login=${ST_LOGIN}&key=${ST_KEY}`, {
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (data.status !== 200) return NextResponse.json({ configured: true, valid: false, error: data.msg });

    // Get file count
    const listRes = await fetch(`${ST_API}/file/listfolder?login=${ST_LOGIN}&key=${ST_KEY}`, {
      signal: AbortSignal.timeout(8000),
    });
    const listData = await listRes.json();
    const filesTotal = listData.result?.files?.length || 0;

    return NextResponse.json({
      configured: true, valid: true,
      email: data.result?.email,
      filesTotal,
    });
  } catch {
    return NextResponse.json({ configured: true, valid: false, error: 'Could not reach Streamtape API' });
  }
}