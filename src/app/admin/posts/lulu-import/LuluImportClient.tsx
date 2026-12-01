'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Category { id: string; name: string; }

interface ImportResult {
  url: string;
  success: boolean;
  title?: string;
  error?: string;
}

export default function LuluImportClient({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [urlText, setUrlText] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [done, setDone] = useState(false);

  // Parse textarea into clean URL list
  const urls = urlText
    .split(/[\n,]+/)
    .map(u => u.trim())
    .filter(u => u.length > 0);

  const validUrls = urls.filter(u => {
    try {
      const h = new URL(u).hostname.replace('www.', '');
      return h.includes('luluvdo') || h.includes('lulustream') || h.includes('lplaygo');
    } catch { return false; }
  });

  const invalidUrls = urls.filter(u => !validUrls.includes(u));

  async function handleImport() {
    if (validUrls.length === 0 || !categoryId) return;
    setLoading(true);
    setDone(false);
    setResults([]);

    const res = await fetch('/api/admin/lulu-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls: validUrls, categoryId, status }),
    });
    const data = await res.json();
    setResults(data.results || []);
    setDone(true);
    setLoading(false);
  }

  // ── Results screen ──
  if (done) {
    const succeeded = results.filter(r => r.success).length;
    return (
      <div style={{ maxWidth: 680 }}>
        <div style={{ background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 16, padding: 32 }}>
          {/* Summary */}
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{ fontSize: 52, marginBottom: 10 }}>
              {succeeded === results.length ? '🎉' : succeeded > 0 ? '⚠️' : '❌'}
            </div>
            <h2 style={{ fontSize: 22, fontWeight: 900, color: '#111', marginBottom: 6 }}>
              {succeeded} of {results.length} imported
            </h2>
            <p style={{ fontSize: 14, color: '#888' }}>
              {succeeded === results.length
                ? 'All videos imported successfully!'
                : `${results.length - succeeded} failed — check errors below.`}
            </p>
          </div>

          {/* Result rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 28, maxHeight: 380, overflowY: 'auto' }}>
            {results.map((r, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 16px',
                borderRadius: 10,
                background: r.success ? '#ecfdf5' : '#fff8f8',
                border: `1.5px solid ${r.success ? '#a7f3d0' : '#fecdd3'}`,
              }}>
                <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{r.success ? '✅' : '❌'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {r.title && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#111', marginBottom: 2 }}>{r.title}</div>
                  )}
                  <div style={{ fontSize: 11, color: '#888', wordBreak: 'break-all' }}>{r.url}</div>
                  {r.error && (
                    <div style={{ fontSize: 12, color: '#e50935', marginTop: 4, fontWeight: 600 }}>⚠ {r.error}</div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => { setDone(false); setUrlText(''); setResults([]); }}
              style={{ flex: 1, padding: '12px', borderRadius: 10, border: '1.5px solid #e0e0e0', background: '#fff', fontSize: 14, fontWeight: 600, color: '#555', cursor: 'pointer' }}>
              Import More
            </button>
            <button onClick={() => router.push('/admin/posts')}
              style={{ flex: 1, padding: '12px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#8B5CF6,#6D28D9)', fontSize: 14, fontWeight: 700, color: '#fff', cursor: 'pointer' }}>
              View All Posts
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Import form ──
  return (
    <div style={{ maxWidth: 680 }}>

      {/* How it works banner */}
      <div style={{ background: 'linear-gradient(135deg,rgba(139,92,246,0.08),rgba(109,40,217,0.05))', border: '1.5px solid rgba(139,92,246,0.2)', borderRadius: 12, padding: '14px 18px', marginBottom: 24, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 22, flexShrink: 0 }}>⚡</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#6D28D9', marginBottom: 4 }}>Auto-import from LuluStream</div>
          <div style={{ fontSize: 13, color: '#666', lineHeight: 1.6 }}>
            Paste one or more <strong>luluvdo.com</strong>, <strong>lulustream.com</strong>, or <strong>lplaygo.com</strong> URLs — one per line.
            The title and thumbnail will be fetched automatically and posts will be created instantly.
          </div>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 16, padding: 24 }}>

        {/* URL textarea */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>
            LuluStream URLs
            {urls.length > 0 && (
              <span style={{ marginLeft: 10, fontSize: 11, fontWeight: 600, color: validUrls.length === urls.length ? '#10b981' : '#f59e0b', textTransform: 'none', letterSpacing: 0 }}>
                {validUrls.length} valid{invalidUrls.length > 0 ? `, ${invalidUrls.length} invalid` : ''}
              </span>
            )}
          </label>
          <textarea
            value={urlText}
            onChange={e => setUrlText(e.target.value)}
            placeholder={`https://luluvdo.com/v/abc123\nhttps://luluvdo.com/v/def456\nhttps://luluvdo.com/v/ghi789`}
            rows={10}
            style={{
              width: '100%', padding: '12px 14px', borderRadius: 10,
              border: '1.5px solid #e0e0e0', fontSize: 13, color: '#111',
              fontFamily: 'monospace', lineHeight: 1.7, resize: 'vertical',
              outline: 'none', boxSizing: 'border-box', background: '#fafafa',
            }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')}
            onBlur={e => (e.target.style.borderColor = '#e0e0e0')}
          />
          {invalidUrls.length > 0 && (
            <div style={{ marginTop: 6, fontSize: 12, color: '#f59e0b', fontWeight: 600 }}>
              ⚠ Skipped (not LuluStream): {invalidUrls.join(', ')}
            </div>
          )}
        </div>

        {/* Category + status row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>Category *</label>
            <select
              value={categoryId}
              onChange={e => setCategoryId(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1.5px solid #e0e0e0', fontSize: 13, color: '#111', background: '#fff', cursor: 'pointer', outline: 'none' }}
              onFocus={e => (e.target.style.borderColor = '#8B5CF6')}
              onBlur={e => (e.target.style.borderColor = '#e0e0e0')}
            >
              <option value="">Select category...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>Publish as</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['PUBLISHED', 'DRAFT'] as const).map(s => (
                <button key={s} onClick={() => setStatus(s)} style={{
                  flex: 1, padding: '10px 8px', borderRadius: 9, border: '1.5px solid',
                  borderColor: status === s ? '#8B5CF6' : '#e0e0e0',
                  background: status === s ? 'rgba(139,92,246,0.08)' : '#fff',
                  color: status === s ? '#6D28D9' : '#888',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer',
                }}>
                  {s === 'PUBLISHED' ? '🌐 Publish' : '📝 Draft'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Submit */}
        <button
          onClick={handleImport}
          disabled={loading || validUrls.length === 0 || !categoryId}
          style={{
            width: '100%', padding: '14px', borderRadius: 10, border: 'none',
            background: loading || validUrls.length === 0 || !categoryId
              ? '#e0e0e0'
              : 'linear-gradient(135deg,#8B5CF6,#6D28D9)',
            color: loading || validUrls.length === 0 || !categoryId ? '#aaa' : '#fff',
            fontSize: 15, fontWeight: 800, cursor: loading || validUrls.length === 0 || !categoryId ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            transition: 'all .2s',
          }}
        >
          {loading ? (
            <>
              <span style={{ display: 'inline-block', width: 16, height: 16, border: '2.5px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
              Importing {validUrls.length} video{validUrls.length !== 1 ? 's' : ''}…
            </>
          ) : (
            <>
              ⚡ Import {validUrls.length > 0 ? `${validUrls.length} ` : ''}Video{validUrls.length !== 1 ? 's' : ''}
            </>
          )}
        </button>

        {loading && (
          <p style={{ textAlign: 'center', fontSize: 12, color: '#888', marginTop: 10 }}>
            Fetching titles and thumbnails from LuluStream… this may take a few seconds.
          </p>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
