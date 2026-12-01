import type { Metadata } from 'next';
import './globals.css';
import AgeGate from '@/components/layout/AgeGate';

export const metadata: Metadata = {
  title: {
    default: 'MMSVault – Trending Adult Media Directory',
    template: '%s | MMSVault',
  },
  description:
    'MMSVault – the premier 18+ adult media directory. Browse trending and latest viral content. Adults only.',
  robots: { index: false, follow: false },
  openGraph: {
    type: 'website',
    siteName: 'MMSVault',
  },
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      </head>
      <body style={{ background: '#f7f7f7', color: '#111', minHeight: '100vh' }}>
        <AgeGate>{children}</AgeGate>
      </body>
    </html>
  );
}
