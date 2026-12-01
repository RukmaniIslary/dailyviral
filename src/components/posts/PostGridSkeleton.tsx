export default function PostGridSkeleton({ count = 8, columns = 4 }: { count?: number; columns?: 2 | 3 | 4 }) {
  const colMap = { 2: 'repeat(2,1fr)', 3: 'repeat(3,1fr)', 4: 'repeat(4,1fr)' };

  return (
    <>
      <style>{`
        @keyframes shimmer {
          0%   { background-position: -600px 0; }
          100% { background-position: 600px 0; }
        }
        .skeleton-box {
          background: linear-gradient(90deg, #ececec 25%, #f5f5f5 50%, #ececec 75%);
          background-size: 600px 100%;
          animation: shimmer 1.4s infinite linear;
          border-radius: 6px;
        }
        .skeleton-grid {
          display: grid;
          grid-template-columns: ${colMap[columns]};
          gap: 16px;
        }
        @media (max-width: 1024px) { .skeleton-grid { grid-template-columns: repeat(3,1fr); } }
        @media (max-width: 768px)  { .skeleton-grid { grid-template-columns: repeat(2,1fr); } }
        @media (max-width: 540px)  { .skeleton-grid { grid-template-columns: 1fr; gap: 12px; } }
      `}</style>
      <div className="skeleton-grid">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} style={{ borderRadius: 12, overflow: 'hidden', background: '#fff', boxShadow: '0 1px 6px rgba(0,0,0,0.05)' }}>
            <div className="skeleton-box" style={{ width: '100%', aspectRatio: '4/3' }} />
            <div style={{ padding: '10px 12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="skeleton-box" style={{ height: 13, width: '90%' }} />
              <div className="skeleton-box" style={{ height: 13, width: '70%' }} />
              <div className="skeleton-box" style={{ height: 11, width: '40%', marginTop: 2 }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
