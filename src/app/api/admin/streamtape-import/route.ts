import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';
import { generateShortId } from '@/lib/utils/shortId';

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
    if (parts.length >= 2 && (parts[0] === 'v' || parts[0] === 'e' || parts[0] === 'd')) {
      const id = parts[1];
      if (/^[a-zA-Z0-9]+$/.test(id)) return id;
    }
    if (parts.length === 1 && /^[a-zA-Z0-9]+$/.test(parts[0])) return parts[0];
    for (const part of [...parts].reverse()) {
      if (/^[a-zA-Z0-9]{10,}$/.test(part)) return part;
    }
    return '';
  } catch {
    if (/^[a-zA-Z0-9]{10,}$/.test(raw.trim())) return raw.trim();
    return '';
  }
}

function isStreamtapeHost(url: string): boolean {
  try {
    return new URL(url).hostname.replace('www.', '').includes('streamtape');
  } catch { return false; }
}

function cleanTitle(name: string): string {
  return name
    .replace(/^Thumb_/i, '')        // strip Thumb_ prefix
    .replace(/\.[^.]+$/, '')        // strip extension
    .replace(/[-_]+/g, ' ')         // hyphens/underscores → spaces
    .trim() || 'Untitled Video';
}

// Streamtape thumbnail direct stream URL — works because Streamtape serves
// thumbnail files (Thumb_*.jpg) stored in your account as streamable files
function getThumbnailStreamUrl(thumbLinkId: string): string {
  return `https://streamtape.com/v/${thumbLinkId}`;
}

// Fetch all files from account (handles pagination)
async function fetchAllFiles(): Promise<Array<{ linkid: string; name: string }>> {
  const all: Array<{ linkid: string; name: string }> = [];
  // Streamtape listfolder returns root folder — no pagination needed normally
  const res = await fetch(`${ST_API}/file/listfolder?login=${ST_LOGIN}&key=${ST_KEY}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 200) throw new Error(data.msg || 'Could not list files');
  const files: Array<{ linkid: string; name: string }> = data.result?.files || [];
  all.push(...files);
  return all;
}

// Fetch file info for URL-based import
async function fetchSTFileInfo(fileId: string): Promise<{ title: string; thumbnail: string; url: string }> {
  const url = `https://streamtape.com/v/${fileId}`;
  const res = await fetch(`${ST_API}/file/info?file=${fileId}&login=${ST_LOGIN}&key=${ST_KEY}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 200) throw new Error(data.msg || 'API error');
  const info = data.result?.[fileId] || Object.values(data.result || {})[0] as { name?: string; status?: number };
  if (!info) throw new Error('File not found');
  if ((info as { status?: number }).status === 404) throw new Error('File not found or deleted');
  const title = cleanTitle((info as { name?: string }).name || '');
  // Try to find matching thumbnail in account files
  const thumbnail = `https://placehold.co/640x360/1a1a2e/8B5CF6?text=${encodeURIComponent(title.substring(0, 30))}`;
  return { title, thumbnail, url };
}

// ── POST ──
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ST_LOGIN || !ST_KEY) return NextResponse.json({ error: 'STREAMTAPE_LOGIN and STREAMTAPE_KEY not configured.' }, { status: 500 });

  const body = await req.json();
  const { categoryId, status } = body;
  if (!categoryId) return NextResponse.json({ error: 'Category is required' }, { status: 400 });

  type Result = { url: string; success: boolean; title?: string; error?: string };
  const results: Result[] = [];

  // ── MODE 1: Import All ──
  if (body.importAll) {
    let allFiles: Array<{ linkid: string; name: string }>;
    try {
      allFiles = await fetchAllFiles();
    } catch (err: unknown) {
      return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to fetch files' }, { status: 500 });
    }

    if (body.debug) return NextResponse.json({ files: allFiles.slice(0, 10) });

    if (!allFiles.length) return NextResponse.json({ error: 'No files found in your Streamtape account' }, { status: 404 });

    // Separate thumbnails (Thumb_*.jpg) from videos
    const thumbFiles = allFiles.filter(f => /^Thumb_/i.test(f.name));
    const videoFiles = allFiles.filter(f => !/^Thumb_/i.test(f.name));

    // Build thumbnail lookup: base video name → thumbnail linkid
    // e.g. "Thumb_myvideo.mp4.jpg" matches "myvideo.mp4"
    const thumbMap = new Map<string, string>();
    for (const t of thumbFiles) {
      // Strip "Thumb_" prefix and ".jpg" suffix to get base name
      const baseName = t.name.replace(/^Thumb_/i, '').replace(/\.jpe?g$/i, '').toLowerCase();
      thumbMap.set(baseName, t.linkid);
    }

    for (const f of videoFiles) {
      const fileId = f.linkid;
      if (!fileId || !/^[a-zA-Z0-9]+$/.test(fileId)) {
        results.push({ url: f.name, success: false, error: `Invalid file ID: "${fileId}"` });
        continue;
      }

      const title = cleanTitle(f.name);
      const url = `https://streamtape.com/v/${fileId}`;

      // Try to find matching thumbnail
      const videoBaseName = f.name.toLowerCase();
      const thumbId = thumbMap.get(videoBaseName) || thumbMap.get(f.name.replace(/\.[^.]+$/, '').toLowerCase());
      const thumbnail = thumbId
        ? getThumbnailStreamUrl(thumbId)
        : `https://placehold.co/640x360/1a1a2e/8B5CF6?text=${encodeURIComponent(title.substring(0, 30))}`;

      try {
        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({
          data: { title, slug, shortId: generateShortId(), thumbnailUrl: thumbnail, externalUrl: url, categoryId, isFeatured: false, status: status || 'PUBLISHED', publishedAt: (status || 'PUBLISHED') === 'PUBLISHED' ? new Date() : null, description: null },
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

    const fileIds = urls.filter(u => isStreamtapeHost(u.trim())).map(u => extractFileId(u.trim())).filter(Boolean);
    if (!fileIds.length) return NextResponse.json({ error: 'No valid streamtape.com URLs found' }, { status: 400 });

    // Fetch all account files once to look up thumbnails
    let allFiles: Array<{ linkid: string; name: string }> = [];
    try { allFiles = await fetchAllFiles(); } catch { /* skip thumbnail matching */ }
    const thumbFiles = allFiles.filter(f => /^Thumb_/i.test(f.name));
    const thumbMap = new Map<string, string>();
    for (const t of thumbFiles) {
      const baseName = t.name.replace(/^Thumb_/i, '').replace(/\.jpe?g$/i, '').toLowerCase();
      thumbMap.set(baseName, t.linkid);
    }

    for (const fileId of fileIds) {
      try {
        const { title, url } = await fetchSTFileInfo(fileId);
        // Look up thumbnail from account files
        const matchingThumb = allFiles.find(f => /^Thumb_/i.test(f.name) && f.name.toLowerCase().includes(fileId.toLowerCase()));
        const thumbId = matchingThumb?.linkid;
        const thumbnail = thumbId
          ? getThumbnailStreamUrl(thumbId)
          : `https://placehold.co/640x360/1a1a2e/8B5CF6?text=${encodeURIComponent(title.substring(0, 30))}`;

        const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
        if (existing) { results.push({ url, success: false, title, error: 'Already imported' }); continue; }
        const slug = await uniqueSlug(generateSlug(title));
        await prisma.post.create({
          data: { title, slug, shortId: generateShortId(), thumbnailUrl: thumbnail, externalUrl: url, categoryId, isFeatured: false, status: status || 'PUBLISHED', publishedAt: (status || 'PUBLISHED') === 'PUBLISHED' ? new Date() : null, description: null },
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

// ── GET: check API status ──
export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!ST_LOGIN || !ST_KEY) return NextResponse.json({ configured: false, error: 'STREAMTAPE_LOGIN and STREAMTAPE_KEY not set' });

  try {
    const res = await fetch(`${ST_API}/account/info?login=${ST_LOGIN}&key=${ST_KEY}`, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    if (data.status !== 200) return NextResponse.json({ configured: true, valid: false, error: data.msg });

    const listRes = await fetch(`${ST_API}/file/listfolder?login=${ST_LOGIN}&key=${ST_KEY}`, { signal: AbortSignal.timeout(8000) });
    const listData = await listRes.json();
    // Count only video files (not Thumb_ files)
    const allFiles: Array<{ name: string }> = listData.result?.files || [];
    const videoCount = allFiles.filter(f => !/^Thumb_/i.test(f.name)).length;

    return NextResponse.json({ configured: true, valid: true, email: data.result?.email, filesTotal: videoCount });
  } catch {
    return NextResponse.json({ configured: true, valid: false, error: 'Could not reach Streamtape API' });
  }
}

