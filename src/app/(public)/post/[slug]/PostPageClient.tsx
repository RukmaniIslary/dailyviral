'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import PostGrid from '@/components/posts/PostGrid';
import { formatDate } from '@/lib/utils/date';
import ReportModal from '@/components/posts/ReportModal';

interface Post {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string;
  externalUrl: string;
  views: number;
  clicks: number;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  category: { id: string; name: string; slug: string };
  tags: Array<{ tag: { id: string; name: string; slug: string } }>;
}

interface RelatedPost {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string;
  views: number;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  category: { name: string; slug: string };
}

// Detect embeddable URLs and return an iframe src
function getEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace('www.', '');

    // LuluStream: luluvdo.com/e/xxxx or lulustream.com/e/xxxx
    if (host === 'luluvdo.com' || host === 'lulustream.com') {
      // already an embed link
      if (u.pathname.startsWith('/e/')) return url;
      // convert watch link to embed
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return `https://${host}/e/${id}`;
    }

    // Streamtape: streamtape.com/v/xxxx → streamtape.com/e/xxxx
    if (host === 'streamtape.com' || host === 'streamtape.to') {
      if (u.pathname.startsWith('/e/')) return url;
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return `https://streamtape.com/e/${id}/`;
    }

    // Mixdrop: mixdrop.ag/f/xxxx → mixdrop.ag/e/xxxx
    if (host.includes('mixdrop')) {
      if (u.pathname.startsWith('/e/')) return url;
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return `https://mixdrop.ag/e/${id}`;
    }

    // Doodstream: dood.watch/d/xxxx → dood.watch/e/xxxx
    if (host.includes('dood') || host === 'ds2play.com') {
      if (u.pathname.startsWith('/e/')) return url;
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return `${u.origin}/e/${id}`;
    }

    // Filemoon: filemoon.sx/e/xxxx
    if (host.includes('filemoon') || host.includes('moonfiles')) {
      if (u.pathname.startsWith('/e/')) return url;
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return `https://filemoon.sx/e/${id}`;
    }

    // Voe: voe.sx/e/xxxx
    if (host === 'voe.sx') {
      if (u.pathname.startsWith('/e/')) return url;
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id) return `https://voe.sx/e/${id}`;
    }

    // If the URL already looks like an embed (has /e/ in path)
    if (u.pathname.startsWith('/e/')) return url;

    return null;
  } catch {
    return null;
  }
}

function ShareButtons({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);

  function copyLink() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const waUrl = `https://wa.me/?text=${encodeURIComponent(title + ' ' + url)}`;
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
  const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;

  const btnBase: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 7,
    padding: '9px 16px', borderRadius: 10, border: 'none',
    fontSize: 13, fontWeight: 700, cursor: 'pointer',
    textDecoration: 'none', flexShrink: 0,
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
      <span style={{ fontSize: 13, fontWeight: 700, color: '#888', alignSelf: 'center', marginRight: 4 }}>Share:</span>

      {/* WhatsApp */}
      <a href={waUrl} target="_blank" rel="noopener noreferrer"
        style={{ ...btnBase, background: '#25D366', color: '#fff' }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
          <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.554 4.112 1.523 5.84L.057 23.428a.5.5 0 0 0 .515.572l5.783-1.517A11.95 11.95 0 0 0 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.853 0-3.593-.5-5.093-1.373l-.364-.216-3.779.991 1.01-3.681-.237-.38A9.96 9.96 0 0 1 2 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
        </svg>
        WhatsApp
      </a>

      {/* Telegram */}
      <a href={tgUrl} target="_blank" rel="noopener noreferrer"
        style={{ ...btnBase, background: '#0088cc', color: '#fff' }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12L7.17 13.617l-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.978.942z"/>
        </svg>
        Telegram
      </a>

      {/* Twitter/X */}
      <a href={twUrl} target="_blank" rel="noopener noreferrer"
        style={{ ...btnBase, background: '#000', color: '#fff' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
        </svg>
        X
      </a>

      {/* Copy link */}
      <button onClick={copyLink}
        style={{ ...btnBase, background: copied ? '#10b981' : '#f3f4f6', color: copied ? '#fff' : '#555', border: '1.5px solid #e0e0e0' }}>
        {copied ? (
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            Copied!
          </>
        ) : (
          <>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copy Link
          </>
        )}
      </button>
    </div>
  );
}

export default function PostPageClient({ post, related }: { post: Post; related: RelatedPost[] }) {
  const [reportOpen, setReportOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pageUrl, setPageUrl] = useState('');

  useEffect(() => {
    setPageUrl(window.location.href);
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'view', postId: post.id }),
    }).catch(() => {});
  }, [post.id]);

  async function handleVisit() {
    setLoading(true);
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'click', postId: post.id }),
      });
      const data = await res.json();
      window.open(data.redirectUrl || post.externalUrl, '_blank', 'noopener,noreferrer');
    } catch {
      window.open(post.externalUrl, '_blank', 'noopener,noreferrer');
    } finally {
      setLoading(false);
    }
  }

  const date = post.publishedAt || post.createdAt;
  const embedUrl = getEmbedUrl(post.externalUrl);

  return (
    <div style={{ background: '#f4f5f7', minHeight: '100vh' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 16px 60px' }}>

        {/* Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#999', marginBottom: 20, flexWrap: 'wrap' }}>
          <Link href="/" style={{ color: '#8B5CF6', fontWeight: 600 }}>Home</Link>
          <span>›</span>
          <Link href={`/category/${post.category.slug}`} style={{ color: '#8B5CF6', fontWeight: 600 }}>{post.category.name}</Link>
          <span>›</span>
          <span style={{ color: '#666' }}>{post.title.substring(0, 55)}{post.title.length > 55 ? '…' : ''}</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24 }}>

          {/* ── Main card ── */}
          <div style={{ background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 2px 20px rgba(0,0,0,0.07)' }}>

            {/* ── Video / Thumbnail area ── */}
            <div style={{ background: '#0a0a0a', position: 'relative' }}>
              {embedUrl ? (
                /* Embeddable player */
                <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden' }}>
                  <iframe
                    src={embedUrl}
                    allowFullScreen
                    scrolling="no"
                    frameBorder="0"
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
                    allow="autoplay; fullscreen"
                  />
                </div>
              ) : (
                /* Thumbnail + big play button overlay */
                <div style={{ position: 'relative', cursor: 'pointer' }} onClick={handleVisit}>
                  <img
                    src={post.thumbnailUrl}
                    alt={post.title}
                    style={{ width: '100%', maxHeight: 540, objectFit: 'contain', display: 'block', background: '#111' }}
                    onError={e => {
                      (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='450'%3E%3Crect fill='%231a1a1a' width='800' height='450'/%3E%3Ctext fill='%23555' font-family='sans-serif' font-size='18' x='50%25' y='50%25' text-anchor='middle' dy='.3em'%3EClick to Watch%3C/text%3E%3C/svg%3E";
                    }}
                  />
                  {/* Play overlay */}
                  <div style={{
                    position: 'absolute', inset: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'rgba(0,0,0,0.3)',
                    transition: 'background .2s',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,0,0,0.5)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(0,0,0,0.3)'; }}
                  >
                    <div style={{
                      width: 80, height: 80,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 8px 32px rgba(139,92,246,0.6)',
                      transition: 'transform .2s',
                    }}>
                      <svg width="30" height="30" viewBox="0 0 24 24" fill="white" style={{ marginLeft: 4 }}>
                        <polygon points="5,3 19,12 5,21"/>
                      </svg>
                    </div>
                  </div>
                  {loading && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ color: '#fff', fontSize: 16, fontWeight: 600 }}>Loading…</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div style={{ padding: '24px 28px 32px' }}>

              {/* Category pill + Featured badge */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <Link href={`/category/${post.category.slug}`}
                  style={{ display: 'inline-block', background: 'rgba(139,92,246,0.1)', color: '#8B5CF6', fontSize: 12, fontWeight: 700, padding: '4px 13px', borderRadius: 20, textDecoration: 'none' }}>
                  {post.category.name}
                </Link>
                {post.isFeatured && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(236,72,153,0.1)', color: '#EC4899', fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 20 }}>
                    ⭐ Featured
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 style={{ fontSize: 'clamp(18px, 2.8vw, 26px)', fontWeight: 900, color: '#111', marginBottom: 16, lineHeight: 1.3 }}>
                {post.title}
              </h1>

              {/* Stats bar */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13, color: '#888', marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid #f0f0f0' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  {post.views.toLocaleString()} views
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  {formatDate(date)}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                  {post.clicks.toLocaleString()} plays
                </span>
              </div>

              {/* ── WATCH BUTTON (shown when no embed) ── */}
              {!embedUrl && (
                <div style={{ background: 'linear-gradient(135deg, #1a1a2e, #16213e)', borderRadius: 16, padding: '24px 20px', textAlign: 'center', marginBottom: 24 }}>
                  <p style={{ color: '#94a3b8', fontSize: 14, marginBottom: 16 }}>Click to watch the full video</p>
                  <button
                    onClick={handleVisit}
                    disabled={loading}
                    style={{
                      background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
                      color: '#fff', border: 'none', borderRadius: 50,
                      padding: '16px 48px', fontSize: 20, fontWeight: 900,
                      cursor: 'pointer', letterSpacing: 0.5,
                      display: 'inline-flex', alignItems: 'center', gap: 12,
                      boxShadow: '0 8px 24px rgba(139,92,246,0.4)',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.04)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
                  >
                    <span style={{ width: 36, height: 36, background: 'rgba(255,255,255,0.15)', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><polygon points="5,3 19,12 5,21"/></svg>
                    </span>
                    {loading ? 'Opening…' : 'Watch Full Video'}
                  </button>
                  <p style={{ color: '#64748b', fontSize: 12, marginTop: 10 }}>Opens in a new tab • Free</p>
                </div>
              )}

              {/* If embed is showing, still offer an external link */}
              {embedUrl && (
                <div style={{ marginBottom: 20 }}>
                  <button
                    onClick={handleVisit}
                    disabled={loading}
                    style={{ background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 24px', fontSize: 14, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                    Open on Source Site
                  </button>
                </div>
              )}

              {/* Description */}
              {post.description && (
                <div style={{ background: '#f8f9fa', borderRadius: 12, padding: '18px 20px', marginBottom: 20, borderLeft: '4px solid #8B5CF6' }}>
                  <h3 style={{ fontSize: 12, fontWeight: 700, color: '#8B5CF6', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Description</h3>
                  <p style={{ fontSize: 14, color: '#444', lineHeight: 1.75, margin: 0 }}>{post.description}</p>
                </div>
              )}

              {/* Tags */}
              {post.tags.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <h3 style={{ fontSize: 12, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Tags</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                    {post.tags.map(({ tag }) => (
                      <Link key={tag.id} href={`/search?q=${encodeURIComponent(tag.name)}`}
                        style={{ padding: '5px 13px', borderRadius: 20, background: '#f4f0ff', color: '#7C3AED', fontSize: 13, fontWeight: 600, textDecoration: 'none', border: '1px solid #e9d5ff' }}
                        onMouseEnter={e => { e.currentTarget.style.background = '#8B5CF6'; e.currentTarget.style.color = '#fff'; }}
                        onMouseLeave={e => { e.currentTarget.style.background = '#f4f0ff'; e.currentTarget.style.color = '#7C3AED'; }}>
                        #{tag.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Share buttons */}
              {pageUrl && <ShareButtons title={post.title} url={pageUrl} />}

              {/* Bottom action bar */}
              <div style={{ display: 'flex', gap: 10, paddingTop: 20, marginTop: 20, borderTop: '1px solid #f0f0f0', flexWrap: 'wrap' }}>
                <button
                  onClick={handleVisit}
                  disabled={loading}
                  style={{ flex: 1, minWidth: 160, background: 'linear-gradient(135deg, #8B5CF6, #6D28D9)', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 20px', fontSize: 15, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="white"><polygon points="5,3 19,12 5,21"/></svg>
                  {loading ? 'Opening…' : 'Watch Full Video'}
                </button>
                <button
                  onClick={() => setReportOpen(true)}
                  style={{ padding: '12px 18px', borderRadius: 10, border: '1.5px solid #e0e0e0', background: '#fff', color: '#999', fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>
                  🚩 Report
                </button>
              </div>

            </div>
          </div>
        </div>

        {/* ── Related Posts ── */}
        {related.length > 0 && (
          <div style={{ marginTop: 44 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <div style={{ width: 4, height: 24, background: 'linear-gradient(180deg, #EC4899, #8B5CF6)', borderRadius: 2 }} />
              <h2 style={{ fontSize: 20, fontWeight: 900, color: '#111' }}>More Like This</h2>
              <Link href={`/category/${post.category.slug}`}
                style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 700, color: '#8B5CF6', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                View all in {post.category.name}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
              </Link>
            </div>
            <PostGrid posts={related} columns={4} />
          </div>
        )}

      </div>

      {reportOpen && <ReportModal postId={post.id} onClose={() => setReportOpen(false)} />}
    </div>
  );
}
