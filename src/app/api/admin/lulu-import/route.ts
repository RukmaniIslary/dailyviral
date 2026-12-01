import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getSessionFromRequest } from '@/lib/auth/session';

function generateSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
    .substring(0, 100) || 'post';
}

async function uniqueSlug(base: string) {
  let slug = base;
  let i = 1;
  while (await prisma.post.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

// Convert any luluvdo/lulustream URL to its embed URL
function toEmbedUrl(raw: string): string {
  const u = new URL(raw);
  const host = u.hostname.replace('www.', '');
  if (u.pathname.startsWith('/e/')) return raw;
  const id = u.pathname.split('/').filter(Boolean).pop() || '';
  return `https://${host}/e/${id}`;
}

// Fetch embed page and extract og:title + og:image from meta tags
async function fetchLuluMeta(embedUrl: string): Promise<{ title: string; thumbnail: string }> {
  const res = await fetch(embedUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      'Accept': 'text/html',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();

  // Extract og:title
  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i) ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const rawTitle = titleMatch?.[1]?.trim() || '';
  // Strip " - LuluStream" or similar suffix
  const title = rawTitle.replace(/\s*[-|]\s*(lulustream|luluvdo|watch online).*$/i, '').trim();

  // Extract og:image
  const imgMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  const thumbnail = imgMatch?.[1]?.trim() || '';

  if (!thumbnail) throw new Error('Could not extract thumbnail from embed page');

  return { title: title || 'Untitled Video', thumbnail };
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { urls, categoryId, status } = await req.json() as {
    urls: string[];
    categoryId: string;
    status: 'PUBLISHED' | 'DRAFT';
  };

  if (!Array.isArray(urls) || urls.length === 0) {
    return NextResponse.json({ error: 'No URLs provided' }, { status: 400 });
  }
  if (urls.length > 50) {
    return NextResponse.json({ error: 'Max 50 URLs at once' }, { status: 400 });
  }
  if (!categoryId) {
    return NextResponse.json({ error: 'Category is required' }, { status: 400 });
  }

  const results: {
    url: string;
    success: boolean;
    title?: string;
    error?: string;
  }[] = [];

  for (const rawUrl of urls) {
    const url = rawUrl.trim();
    if (!url) continue;

    try {
      // Validate it's a lulu URL
      const u = new URL(url);
      const host = u.hostname.replace('www.', '');
      if (!host.includes('luluvdo') && !host.includes('lulustream') && !host.includes('lplaygo')) {
        throw new Error('Only luluvdo.com / lulustream.com / lplaygo.com URLs are supported');
      }

      const embedUrl = toEmbedUrl(url);
      const { title, thumbnail } = await fetchLuluMeta(embedUrl);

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
        url,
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
        details: `LuluStream import: ${succeeded}/${urls.length} posts created`,
      },
    });
  }

  return NextResponse.json({ results, succeeded, failed: urls.length - succeeded });
}
