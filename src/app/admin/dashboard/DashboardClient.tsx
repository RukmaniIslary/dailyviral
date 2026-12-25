'use client';

import Link from 'next/link';
import { formatDate } from '@/lib/utils/date';

interface Post { id: string; title: string; slug: string; shortId: string; status: string; views: number; thumbnailUrl: string; createdAt: string; category: { name: string }; }

interface Props {
  email: string;
  stats: { totalPublished: number; totalDrafts: number; totalCategories: number; totalViews: number; totalClicks: number; pendingReports: number; };
  recentPosts: Post[];
  mostViewed: Post[];
}

const CARDS = [
  { key: 'totalPublished', label: 'Published Posts', icon: '📄', accent: '#10b981', bg: '#ecfdf5' },
  { key: 'totalDrafts',    label: 'Drafts',          icon: '✏️',  accent: '#f59e0b', bg: '#fffbeb' },
  { key: 'totalCategories',label: 'Categories',      icon: '📁',  accent: '#6366f1', bg: '#eef2ff' },
  { key: 'totalViews',     label: 'Total Views',     icon: '👁',  accent: '#00aff0', bg: '#e6f7fe' },
  { key: 'totalClicks',    label: 'Link Clicks',     icon: '🔗',  accent: '#8b5cf6', bg: '#f5f3ff' },
  { key: 'pendingReports', label: 'Pending Reports', icon: '🚩',  accent: '#ef4444', bg: '#fef2f2' },
] as const;

export default function DashboardClient({ email, stats, recentPosts, mostViewed }: Props) {
  return (
    <div style={{ maxWidth: 1200 }}>

      {/* Page header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: '#111', marginBottom: 3 }}>Dashboard</h1>
          <p style={{ fontSize: 13, color: '#888' }}>Welcome back, {email}</p>
        </div>
        <Link href="/admin/posts/new"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: '#00aff0', color: '#fff', padding: '10px 20px', borderRadius: 10, fontWeight: 700, fontSize: 14, textDecoration: 'none', boxShadow: '0 2px 10px rgba(0,175,240,0.3)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Post
        </Link>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 16, marginBottom: 32 }}>
        {CARDS.map(c => (
          <div key={c.key} style={{ background: '#fff', borderRadius: 14, padding: '20px', border: '1px solid #e8ecf0', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: c.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                {c.icon}
              </div>
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: '#111', letterSpacing: -1, lineHeight: 1 }}>
              {stats[c.key].toLocaleString()}
            </div>
            <div style={{ fontSize: 12, color: '#888', marginTop: 6, fontWeight: 500 }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* Quick links */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 32, flexWrap: 'wrap' }}>
        {[
          { label: 'All Posts', href: '/admin/posts' },
          { label: 'Bulk Upload', href: '/admin/posts/bulk' },
          { label: 'Lulu Import', href: '/admin/posts/lulu-import' },
          { label: 'Streamtape Import', href: '/admin/posts/streamtape-import' },
          { label: 'View Reports', href: '/admin/reports' },
          { label: 'Analytics', href: '/admin/analytics' },
        ].map(l => (
          <Link key={l.href} href={l.href}
            style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #e0e6ed', background: '#fff', fontSize: 13, fontWeight: 600, color: '#444', textDecoration: 'none' }}>
            {l.label}
          </Link>
        ))}
      </div>

      {/* Tables */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>

        {/* Recent Posts */}
        <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e8ecf0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid #f0f4f8' }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111' }}>Recent Posts</h2>
            <Link href="/admin/posts" style={{ fontSize: 12, color: '#00aff0', fontWeight: 600, textDecoration: 'none' }}>View all →</Link>
          </div>
          {recentPosts.length === 0
            ? <p style={{ padding: '24px 20px', fontSize: 13, color: '#999', textAlign: 'center' }}>No posts yet</p>
            : recentPosts.map(post => (
              <div key={post.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderBottom: '1px solid #f8f9fb' }}>
                <div style={{ width: 50, height: 34, borderRadius: 6, background: '#f1f5f9', flexShrink: 0, overflow: 'hidden' }}>
                  <img src={post.thumbnailUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link href={`/admin/posts/${post.id}`} style={{ fontSize: 13, fontWeight: 600, color: '#111', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'none' }}>{post.title}</Link>
                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', marginTop: 3 }}>
                    <span style={{ fontSize: 11, color: '#aaa' }}>{post.category.name}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 20, background: post.status === 'PUBLISHED' ? '#ecfdf5' : '#fffbeb', color: post.status === 'PUBLISHED' ? '#10b981' : '#f59e0b' }}>
                      {post.status === 'PUBLISHED' ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </div>
                <span style={{ fontSize: 11, color: '#ccc', flexShrink: 0 }}>{formatDate(post.createdAt)}</span>
              </div>
            ))}
        </div>

        {/* Most Viewed */}
        <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #e8ecf0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #f0f4f8' }}>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: '#111' }}>Most Viewed</h2>
          </div>
          {mostViewed.length === 0
            ? <p style={{ padding: '24px 20px', fontSize: 13, color: '#999', textAlign: 'center' }}>No data yet</p>
            : mostViewed.map((post, i) => (
              <div key={post.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 20px', borderBottom: '1px solid #f8f9fb' }}>
                <div style={{ width: 26, height: 26, borderRadius: 7, background: i === 0 ? '#00aff0' : i === 1 ? '#6366f1' : i === 2 ? '#8b5cf6' : '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800, color: i < 3 ? '#fff' : '#94a3b8', flexShrink: 0 }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Link href={`/p/${post.shortId}`} target="_blank" style={{ fontSize: 13, fontWeight: 600, color: '#111', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'none' }}>{post.title}</Link>
                  <span style={{ fontSize: 11, color: '#aaa' }}>{post.category.name}</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#00aff0', flexShrink: 0 }}>{post.views.toLocaleString()}</span>
              </div>
            ))}
        </div>

      </div>
    </div>
  );
}
