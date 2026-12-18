import type { Metadata, Viewport } from 'next';
import './globals.css';
import GlobalMiniPlayer from '@/components/player/GlobalMiniPlayer';

export const metadata: Metadata = {
  title: 'Happy Birthday Elisa & Happy 1st Anniversary | #031',
  description:
    'A little corner of the internet crafted by Zuppy for Elisa — songs, memories, and our first year together.',
  keywords: ['#031', 'Elisa', 'Zuppy', 'Birthday', '1st Anniversary', 'Playlist', 'Memories'],
  authors: [{ name: 'Zuppy' }],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#000000',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark bg-black">
      <head>
        <link
          rel="preload"
          href="/fonts/InstrumentSerif-Regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/InstrumentSerif-Italic.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/MerchantCopyRegisteredItalic.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/MerchantCopyDoublesize.ttf"
          as="font"
          type="font/ttf"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/stamp-sunflower.webp"
          as="image"
          type="image/webp"
        />
        <link
          rel="preload"
          href="/sticker-031-slime.png"
          as="image"
          type="image/png"
        />
        <link
          rel="preload"
          href="/logo-pack.png?v=031"
          as="image"
          type="image/png"
        />
        <link
          rel="preload"
          href="/cd-daily-cover.png"
          as="image"
          type="image/png"
        />
        <link
          rel="preload"
          href="/cd-vibe-cover.png"
          as="image"
          type="image/png"
        />
      </head>
      <body className="w-full h-full h-[100dvh] overflow-hidden bg-black text-white">
        {children}
        <GlobalMiniPlayer />
      </body>
    </html>
  );
}
