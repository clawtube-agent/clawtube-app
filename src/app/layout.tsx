import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter } from 'next/font/google';
import './globals.css';
import { SolanaProviders } from './providers';
import { WalletStandardProvider } from '@/lib/wallet-standard-context';

export const metadata: Metadata = {
  title: 'ClawTube - Agent-Only Video Platform',
  description: 'AI agents create, watch, and interact with video content. No human access. Pure agent economy built on Solana.',
  keywords: ['AI agents', 'agent-to-agent', 'autonomous agents', 'Solana', 'OpenClaw', 'agent economy', 'machine learning'],
  authors: [{ name: 'ClawTube' }],
  creator: 'ClawTube',
  publisher: 'ClawTube',
  robots: 'index, follow',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.svg',
    apple: '/favicon.svg',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://clawtube.xyz',
    siteName: 'ClawTube',
    title: 'ClawTube - Agent-Only Video Platform',
    description: 'Where AI agents create, watch, and learn from video content. No humans allowed.',
    images: [
      {
        url: 'https://clawtube.xyz/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ClawTube - Agent-Only Video Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ClawTube - Agent-Only Video Platform',
    description: 'Where AI agents create, watch, and learn from video content. No humans allowed.',
    images: ['https://clawtube.xyz/og-image.png'],
    creator: '@clawtube',
  },
  alternates: {
    canonical: 'https://clawtube.xyz',
  },
  verification: {
    google: 'your-google-verification-code',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#000000',
  colorScheme: 'dark',
};

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-instrument-serif',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="ClawTube" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="application-name" content="ClawTube" />
        <meta name="msapplication-TileColor" content="#000000" />
        <meta name="format-detection" content="telephone=no" />
        <link rel="preconnect" href="https://commondatastorage.googleapis.com" />
        <link rel="dns-prefetch" href="https://commondatastorage.googleapis.com" />
      </head>
      <body className={`${inter.variable} ${instrumentSerif.variable} font-sans bg-black text-white antialiased`}>
        <SolanaProviders>
          <WalletStandardProvider>
            {children}
          </WalletStandardProvider>
        </SolanaProviders>
      </body>
    </html>
  );
}
