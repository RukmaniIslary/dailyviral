'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Category { id: string; name: string; }
interface ImportResult { url: string; success: boolean; title?: string; error?: string; }
interface ApiStatus { configured: boolean; valid?: boolean; error?: string; email?: string; filesTotal?: number; }

export default function StreamtapeImportClient({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const [urlText, setUrlText] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [loading, setLoading] = useState(false);
  const [importAllLoading, setImportAllLoading] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [done, setDone] = useState(false);
  const [apiStatus, setApiStatus] = useState<ApiStatus | null>(null);
  const [apiChecking, setApiChecking] = useState(true);

  useEffect(() => {
    fetch('/api/admin/streamtape-import')
      .then(r => r.json())
      .then(d => setApiStatus(d))
      .catch(() => setApiStatus({ configured: false, error: 'Could not check API status' }))
      .finally(() => setApiChecking(false));
  }, []);

  const urls = urlText.split(/[\n,]+/).map(u => u.trim()).filter(Boolean);
  const validUrls = urls.filter(u => {
    try { return new URL(u).hostname.replace('www.', '').includes('streamtape'); }
    catch { return false; }
  });
  const invalidUrls = urls.filter(u => !validUrls.includes(u));

  async function runImport(body: object, isAll = false) {
    if (!categoryId) return;
    isAll ? setImportAllLoading(true) : setLoading(true);
    setDone(false); setResults([]);

    const res = await fetch('/api/admin/streamtape-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, categoryId, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setResults([{ url: '', success: false, error: data.error || 'Request failed' }]);
    } else {
      setResults(data.results || []);
    }
    setDone(true);
    isAll ? setImportAllLoading(false) : setLoading(false);
  }

  // ── Results screen ──
  if (done) {
    const succeeded = results.filter(r => r.success).length;
    const skipped = results.filter(r => !r.success && r.error === 'Already imported').length;
    const failed = results.filter(r => !r.success && r.error !== 'Already imported').length;

    return (
      <div style={{ maxWidth: 700 }}>
        <div style={{ background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 16, padding: 32 }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{ fontSize: 52, marginBottom: 10 }}>{failed === 0 ? '🎉' : succeeded > 0 ? '⚠️' : '❌'}</div>
            <h2 style={{ fontSize: 22, fontWeight: 900, color: '#111', marginBottom: 10 }}>{succeeded} imported</h2>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 20, fontSize: 14 }}>
              {succeeded > 0 && <span style={{ color: '#10b981', fontWeight: 700 }}>✓ {succeeded} created</span>}
              {skipped > 0 && <span style={{ color: '#f59e0b', fontWeight: 700 }}>↩ {skipped} already exist</span>}
              {failed > 0 && <span style={{ color: '#e50935', fontWeight: 700 }}>✗ {failed} failed</span>}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 28, maxHeight: 400, overflowY: 'auto' }}>
            {results.map((r, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 16px', borderRadius: 10,
                background: r.success ? '#ecfdf5' : r.error === 'Already imported' ? '#fffbeb' : '#fff8f8',
                border: `1.5px solid ${r.success ? '#a7f3d0' : r.error === 'Already imported' ? '#fde68a' : '#fecdd3'}`,
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{r.success ? '✅' : r.error === 'Already imported' ? '↩' : '❌'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {r.title && <div style={{ fontSize: 13, fontWeight: 700, color: '#111', marginBottom: 2 }}>{r.title}</div>}
                  <div style={{ fontSize: 11, color: '#888', wordBreak: 'break-all' }}>{r.url}</div>
                  {r.error && r.error !== 'Already imported' && (
                    <div style={{ fontSize: 12, color: '#e50935', marginTop: 4, fontWeight: 600 }}>⚠ {r.error}</div>
                  )}
                </div>
              </div>
            ))}
          </div>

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

  const apiOk = apiStatus?.configured && apiStatus?.valid;
  const canSubmit = apiOk && categoryId;

  return (
    <div style={{ maxWidth: 700 }}>

      {/* API status */}
      <div style={{
        borderRadius: 12, padding: '14px 18px', marginBottom: 20,
        display: 'flex', gap: 12, alignItems: 'flex-start',
        background: apiChecking ? '#f9f9f9' : apiOk ? 'rgba(16,185,129,0.06)' : 'rgba(239,68,68,0.06)',
        border: `1.5px solid ${apiChecking ? '#e0e0e0' : apiOk ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
      }}>
        <span style={{ fontSize: 20, flexShrink: 0 }}>{apiChecking ? '⏳' : apiOk ? '✅' : '🔑'}</span>
        <div style={{ flex: 1 }}>
          {apiChecking && <div style={{ fontSize: 14, color: '#888' }}>Checking API connection…</div>}
          {!apiChecking && apiOk && (
            <>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#059669' }}>Connected to Streamtape</div>
              <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>
                {apiStatus?.email && <span>{apiStatus.email}</span>}
                {apiStatus?.filesTotal !== undefined && <span style={{ marginLeft: 12 }}>📁 {apiStatus.filesTotal} files in root folder</span>}
              </div>
            </>
          )}
          {!apiChecking && !apiOk && (
            <>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#dc2626' }}>
                {apiStatus?.configured ? 'Invalid API credentials' : 'API not configured'}
              </div>
              <div style={{ fontSize: 12, color: '#555', marginTop: 4, lineHeight: 1.6 }}>
                {!apiStatus?.configured ? (
                  <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                    <li>Go to <strong>streamtape.com → Account Settings</strong> and copy your <strong>API Login</strong> and <strong>API Key</strong></li>
                    <li>Open <strong>Vercel → Project → Settings → Environment Variables</strong></li>
                    <li>Add: <code style={{ background: '#f0f0f0', padding: '1px 5px', borderRadius: 4 }}>STREAMTAPE_LOGIN</code> and <code style={{ background: '#f0f0f0', padding: '1px 5px', borderRadius: 4 }}>STREAMTAPE_KEY</code></li>
                    <li>Redeploy</li>
                  </ol>
                ) : `Error: ${apiStatus?.error}`}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Import All */}
      {apiOk && (
        <div style={{ background: 'linear-gradient(135deg,rgba(139,92,246,0.08),rgba(109,40,217,0.04))', border: '1.5px solid rgba(139,92,246,0.2)', borderRadius: 12, padding: '18px 20px', marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#6D28D9', marginBottom: 3 }}>⚡ Import All Videos</div>
              <div style={{ fontSize: 13, color: '#666' }}>
                Import every video from your Streamtape root folder automatically.
                {apiStatus?.filesTotal ? ` (${apiStatus.filesTotal} files)` : ''}
              </div>
            </div>
            <button onClick={() => runImport({ importAll: true }, true)} disabled={importAllLoading || !canSubmit}
              style={{ padding: '11px 24px', borderRadius: 10, border: 'none', cursor: !canSubmit ? 'not-allowed' : 'pointer', background: !canSubmit ? '#e0e0e0' : 'linear-gradient(135deg,#8B5CF6,#6D28D9)', color: !canSubmit ? '#aaa' : '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              {importAllLoading ? (
                <><span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />Importing…</>
              ) : 'Import All'}
            </button>
          </div>
          {!categoryId && <div style={{ fontSize: 12, color: '#f59e0b', fontWeight: 600, marginTop: 8 }}>⚠ Select a category below first</div>}
        </div>
      )}

      {/* URL paste form */}
      <div style={{ background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 16, padding: 24 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#111', marginBottom: 16 }}>Or paste specific Streamtape URLs</div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>
            URLs — one per line
            {urls.length > 0 && (
              <span style={{ marginLeft: 10, fontSize: 11, fontWeight: 600, color: validUrls.length === urls.length ? '#10b981' : '#f59e0b', textTransform: 'none', letterSpacing: 0 }}>
                {validUrls.length} valid{invalidUrls.length > 0 ? `, ${invalidUrls.length} skipped` : ''}
              </span>
            )}
          </label>
          <textarea value={urlText} onChange={e => setUrlText(e.target.value)}
            placeholder={`https://streamtape.com/v/abc123xyz\nhttps://streamtape.com/v/def456uvw`}
            rows={8} style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1.5px solid #e0e0e0', fontSize: 13, color: '#111', fontFamily: 'monospace', lineHeight: 1.7, resize: 'vertical', outline: 'none', boxSizing: 'border-box', background: '#fafafa' }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')}
            onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
          {invalidUrls.length > 0 && (
            <div style={{ marginTop: 6, fontSize: 12, color: '#f59e0b', fontWeight: 600 }}>
              ⚠ Not Streamtape URLs (skipped): {invalidUrls.slice(0, 3).join(', ')}{invalidUrls.length > 3 ? ` +${invalidUrls.length - 3} more` : ''}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>Category *</label>
            <select value={categoryId} onChange={e => setCategoryId(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', borderRadius: 9, border: '1.5px solid #e0e0e0', fontSize: 13, color: '#111', background: '#fff', cursor: 'pointer', outline: 'none' }}
              onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')}>
              <option value="">Select category...</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>Publish as</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['PUBLISHED', 'DRAFT'] as const).map(s => (
                <button key={s} onClick={() => setStatus(s)} style={{ flex: 1, padding: '10px 8px', borderRadius: 9, border: `1.5px solid ${status === s ? '#8B5CF6' : '#e0e0e0'}`, background: status === s ? 'rgba(139,92,246,0.08)' : '#fff', color: status === s ? '#6D28D9' : '#888', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                  {s === 'PUBLISHED' ? '🌐 Publish' : '📝 Draft'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button onClick={() => runImport({ urls: validUrls })} disabled={loading || validUrls.length === 0 || !canSubmit}
          style={{ width: '100%', padding: '14px', borderRadius: 10, border: 'none', background: loading || validUrls.length === 0 || !canSubmit ? '#e0e0e0' : 'linear-gradient(135deg,#8B5CF6,#6D28D9)', color: loading || validUrls.length === 0 || !canSubmit ? '#aaa' : '#fff', fontSize: 15, fontWeight: 800, cursor: loading || validUrls.length === 0 || !canSubmit ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          {loading ? (
            <><span style={{ display: 'inline-block', width: 16, height: 16, border: '2.5px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />Importing {validUrls.length} video{validUrls.length !== 1 ? 's' : ''}…</>
          ) : `⚡ Import ${validUrls.length > 0 ? validUrls.length + ' ' : ''}Video${validUrls.length !== 1 ? 's' : ''}`}
        </button>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
