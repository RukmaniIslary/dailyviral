'use client';

import { useState } from 'react';

interface Settings {
  site_title: string;
  site_tagline: string;
  site_description: string;
  site_url: string;
  contact_email: string;
  dmca_email: string;
  posts_per_page: string;
  hero_title: string;
  hero_subtitle: string;
  maintenance_mode: string;
}

const inp: React.CSSProperties = {
  width: '100%', padding: '10px 13px', borderRadius: 8,
  border: '1.5px solid #e0e0e0', fontSize: 13, color: '#111',
  background: '#fff', outline: 'none', boxSizing: 'border-box',
};

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ fontSize: 12, fontWeight: 700, color: '#555', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.7 }}>{label}</label>
      {children}
      {hint && <p style={{ fontSize: 11, color: '#aaa', marginTop: 5 }}>{hint}</p>}
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <div style={{ background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 14, overflow: 'hidden', marginBottom: 20 }}>
      <div style={{ padding: '16px 22px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 18 }}>{icon}</span>
        <h2 style={{ fontSize: 15, fontWeight: 800, color: '#111', margin: 0 }}>{title}</h2>
      </div>
      <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {children}
      </div>
    </div>
  );
}

export default function SettingsClient({ initial }: { initial: Settings }) {
  const [s, setS] = useState<Settings>(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  function set(key: keyof Settings, value: string) {
    setS(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: s }),
      });
      if (!res.ok) throw new Error('Failed to save');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError('Failed to save settings. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: 640 }}>

      <Section title="Site Identity" icon="🏷️">
        <Field label="Site Title" hint="Shown in browser tab and search results">
          <input value={s.site_title} onChange={e => set('site_title', e.target.value)} style={inp}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
        <Field label="Tagline" hint="Short description shown in search results">
          <input value={s.site_tagline} onChange={e => set('site_tagline', e.target.value)} style={inp}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
        <Field label="Site Description" hint="Meta description for SEO (150–160 chars ideal)">
          <textarea value={s.site_description} onChange={e => set('site_description', e.target.value)}
            rows={3} style={{ ...inp, resize: 'vertical', lineHeight: 1.6 }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
          <p style={{ fontSize: 11, color: s.site_description.length > 160 ? '#e50935' : '#aaa', marginTop: 5 }}>
            {s.site_description.length}/160 characters
          </p>
        </Field>
        <Field label="Site URL" hint="Your live domain — used in sitemap and og tags">
          <input value={s.site_url} onChange={e => set('site_url', e.target.value)} style={{ ...inp, fontFamily: 'monospace' }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
      </Section>

      <Section title="Homepage Hero" icon="🎬">
        <Field label="Hero Title" hint="Big heading on the homepage">
          <input value={s.hero_title} onChange={e => set('hero_title', e.target.value)} style={inp}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
        <Field label="Hero Subtitle" hint="Subheading below the title">
          <input value={s.hero_subtitle} onChange={e => set('hero_subtitle', e.target.value)} style={inp}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
      </Section>

      <Section title="Contact & Legal" icon="📧">
        <Field label="Contact Email">
          <input value={s.contact_email} onChange={e => set('contact_email', e.target.value)} style={{ ...inp, fontFamily: 'monospace' }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
        <Field label="DMCA Email">
          <input value={s.dmca_email} onChange={e => set('dmca_email', e.target.value)} style={{ ...inp, fontFamily: 'monospace' }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
      </Section>

      <Section title="Content" icon="📄">
        <Field label="Posts Per Page" hint="How many posts per page (trending, latest, search)">
          <input type="number" min={6} max={100} value={s.posts_per_page} onChange={e => set('posts_per_page', e.target.value)}
            style={{ ...inp, width: 120 }}
            onFocus={e => (e.target.style.borderColor = '#8B5CF6')} onBlur={e => (e.target.style.borderColor = '#e0e0e0')} />
        </Field>
      </Section>

      <Section title="Maintenance" icon="🔧">
        <Field label="Maintenance Mode" hint="When on, public pages show a coming soon message">
          <div style={{ display: 'flex', gap: 10 }}>
            {(['false', 'true'] as const).map(v => (
              <button key={v} onClick={() => set('maintenance_mode', v)} style={{
                padding: '9px 22px', borderRadius: 9,
                border: `1.5px solid ${s.maintenance_mode === v ? (v === 'true' ? '#e50935' : '#8B5CF6') : '#e0e0e0'}`,
                background: s.maintenance_mode === v ? (v === 'true' ? 'rgba(229,9,53,0.07)' : 'rgba(139,92,246,0.07)') : '#fff',
                color: s.maintenance_mode === v ? (v === 'true' ? '#e50935' : '#8B5CF6') : '#888',
                fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}>
                {v === 'false' ? '✅ Site Live' : '🔧 Maintenance On'}
              </button>
            ))}
          </div>
        </Field>
      </Section>

      {/* Save bar */}
      <div style={{ position: 'sticky', bottom: 20, display: 'flex', alignItems: 'center', gap: 14, background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 12, padding: '14px 20px', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}>
        <button onClick={handleSave} disabled={saving} style={{
          padding: '11px 32px', borderRadius: 9, border: 'none',
          background: saving ? '#e0e0e0' : 'linear-gradient(135deg,#8B5CF6,#6D28D9)',
          color: saving ? '#aaa' : '#fff', fontSize: 14, fontWeight: 800,
          cursor: saving ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          {saving ? (
            <>
              <span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
              Saving…
            </>
          ) : '💾 Save Settings'}
        </button>
        {saved && (
          <span style={{ fontSize: 13, fontWeight: 700, color: '#10b981', display: 'flex', alignItems: 'center', gap: 6 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            Saved successfully
          </span>
        )}
        {error && <span style={{ fontSize: 13, fontWeight: 600, color: '#e50935' }}>⚠ {error}</span>}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
