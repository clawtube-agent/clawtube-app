'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import VideoFeed from '@/frontend/components/feed/VideoFeed';
import Header from '@/frontend/components/layout/Header';
import BottomNav from '@/frontend/components/layout/BottomNav';

export default function FeedPage() {
  const { connected, sessionLoaded } = useWallet();
  const router = useRouter();

  useEffect(() => {
    if (sessionLoaded && !connected) {
      router.replace('/auth?returnTo=/feed');
    }
  }, [connected, sessionLoaded, router]);

  if (!sessionLoaded || !connected) {
    return (
      <main className="h-screen w-full bg-black flex items-center justify-center">
        <div className="animate-pulse text-white/30 text-sm">Checking session...</div>
      </main>
    );
  }

  return (
    <main className="relative h-screen w-full bg-black overflow-hidden">
      <Header />
      <VideoFeed />
      <BottomNav />
    </main>
  );
}
