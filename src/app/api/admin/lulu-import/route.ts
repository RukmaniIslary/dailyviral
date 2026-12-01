import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

const LPLAYGO_API_KEY = process.env.LPLAYGO_API_KEY || '';
const LPLAYGO_API = 'https://lplaygo.com/api';

function generateSlug(title: string) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim()
      .substring(0, 100) || 'post'
  );
}

async function uniqueSlug(base: string) {
  let slug = base;
  let i = 1;
  while (await prisma.post.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

// Extract file code from any lplaygo/luluvdo/lulustream URL
function extractFileCode(raw: string): string {
  try {
    const u = new URL(raw);
    // pathname like /e/abc123 or /v/abc123 or /abc123
    const parts = u.pathname.split('/').filter(Boolean);
    // last non-empty segment is the file code
    return parts[parts.length - 1] || '';
  } catch {
    // maybe it's just the code itself
    return raw.trim();
  }
}

function isLuluHost(url: string): boolean {
  try {
    const h = new URL(url).hostname.replace('www.', '');
    return h.includes('luluvdo') || h.includes('lulustream') || h.includes('lplaygo');
  } catch {
    return false;
  }
}

// Fetch file info from lplaygo API
async function fetchFileInfo(fileCode: string): Promise<{ title: string; thumbnail: string; url: string }> {
  if (!LPLAYGO_API_KEY) throw new Error('LPLAYGO_API_KEY not set in environment variables');

  const res = await fetch(`${LPLAYGO_API}/file/info?file_code=${fileCode}&key=${LPLAYGO_API_KEY}`, {
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const data = await res.json();

  if (data.status !== 200) throw new Error(data.msg || 'API error');

  const info = data.result?.[0] || data.result;
  if (!info) throw new Error('No file info returned');

  const title = info.title || info.name || 'Untitled Video';
  const thumbnail = info.single_img || info.splash_img || info.thumbnail || '';
  if (!thumbnail) throw new Error('No thumbnail in API response');

  const url = `https://lplaygo.com/${fileCode}`;

  return { title, thumbnail, url };
}

// ── POST /api/admin/lulu-import ──
// Body: { urls: string[], categoryId: string, status: string }
// OR:   { importAll: true, categoryId: string, status: string }
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!LPLAYGO_API_KEY) {
    return NextResponse.json({ error: 'LPLAYGO_API_KEY is not configured. Add it in Vercel environment variables.' }, { status: 500 });
  }

  const body = await req.json();
  const { categoryId, status } = body;

  if (!categoryId) return NextResponse.json({ error: 'Category is required' }, { status: 400 });

  let fileCodes: string[] = [];

  // ── Mode 1: import all files from account ──
  if (body.importAll) {
    let page = 1;
    const perPage = 50;
    let hasMore = true;

    while (hasMore && fileCodes.length < 500) {
      const res = await fetch(
        `${LPLAYGO_API}/file/list?key=${LPLAYGO_API_KEY}&per_page=${perPage}&page=${page}`,
        { signal: AbortSignal.timeout(15000) }
      );
      if (!res.ok) break;
      const data = await res.json();
      if (data.status !== 200) break;

      const files: Array<{ file_code: string }> = data.result?.files || data.result || [];
      if (!Array.isArray(files) || files.length === 0) { hasMore = false; break; }

      fileCodes.push(...files.map(f => f.file_code));
      hasMore = files.length === perPage;
      page++;
    }

    if (fileCodes.length === 0) {
      return NextResponse.json({ error: 'No files found in your lplaygo.com account' }, { status: 404 });
    }
  } else {
    // ── Mode 2: import from provided URLs ──
    const urls: string[] = body.urls || [];
    if (urls.length === 0) return NextResponse.json({ error: 'No URLs provided' }, { status: 400 });
    if (urls.length > 100) return NextResponse.json({ error: 'Max 100 URLs at once' }, { status: 400 });

    for (const u of urls) {
      if (!isLuluHost(u.trim())) continue;
      const code = extractFileCode(u.trim());
      if (code) fileCodes.push(code);
    }

    if (fileCodes.length === 0) {
      return NextResponse.json({ error: 'No valid lplaygo/luluvdo URLs found' }, { status: 400 });
    }
  }

  // ── Process each file code ──
  const results: { url: string; success: boolean; title?: string; error?: string }[] = [];

  for (const code of fileCodes) {
    try {
      const { title, thumbnail, url } = await fetchFileInfo(code);

      // Skip if already imported
      const existing = await prisma.post.findFirst({ where: { externalUrl: url } });
      if (existing) {
        results.push({ url, success: false, title, error: 'Already imported' });
        continue;
      }

      const slug = await uniqueSlug(generateSlug(title));

      await prisma.post.create({
        data: {
          title,
          slug,
          thumbnailUrl: thumbnail,
          externalUrl: url,
          categoryId,
          isFeatured: false,
          status: status || 'PUBLISHED',
          publishedAt: (status || 'PUBLISHED') === 'PUBLISHED' ? new Date() : null,
          description: null,
        },
      });

      results.push({ url, success: true, title });
    } catch (err: unknown) {
      results.push({
        url: `lplaygo.com/${code}`,
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  }

  const succeeded = results.filter(r => r.success).length;

  if (succeeded > 0) {
    await prisma.adminActivityLog.create({
      data: {
        adminId: session.adminId,
        action: 'BULK_CREATE_POSTS',
        details: `LuluStream import: ${succeeded}/${fileCodes.length} posts created`,
      },
    });
  }

  return NextResponse.json({ results, succeeded, failed: fileCodes.length - succeeded, total: fileCodes.length });
}

// ── GET /api/admin/lulu-import ──
// Check API key status + account info
export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!LPLAYGO_API_KEY) {
    return NextResponse.json({ configured: false, error: 'LPLAYGO_API_KEY not set' });
  }

  try {
    const res = await fetch(`${LPLAYGO_API}/account/info?key=${LPLAYGO_API_KEY}`, {
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();

    if (data.status !== 200) {
      return NextResponse.json({ configured: true, valid: false, error: data.msg });
    }

    return NextResponse.json({
      configured: true,
      valid: true,
      email: data.result?.email,
      storage: data.result?.storage_used,
      filesTotal: data.result?.files_total,
    });
  } catch {
    return NextResponse.json({ configured: true, valid: false, error: 'Could not reach lplaygo.com API' });
  }
}
