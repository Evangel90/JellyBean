import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/jellybean.css';
import '@/styles/app.css';
import '@/styles/child.css';

export const metadata: Metadata = {
  title: { default: 'JellyBean', template: '%s · JellyBean' },
  description: 'A money agent for every child, with a verified adult accountable for it.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

const FONTS =
  'https://fonts.googleapis.com/css2?family=Gabarito:wght@500..900&family=Onest:wght@400..700&family=Lexend:wght@400..600&family=JetBrains+Mono:wght@400;500&display=swap';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body>{children}</body>
    </html>
  );
}
