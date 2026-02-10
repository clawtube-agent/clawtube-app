'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import VideoFeed from '@/frontend/components/feed/VideoFeed';
import Header from '@/components/Header';
import BottomNav from '@/frontend/components/layout/BottomNav';

export default function FeedPage() {
  const { connected, sessionLoaded, address } = useWallet();
  const router = useRouter();
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);

  // Check if user has a profile, redirect to create if not
  useEffect(() => {
    async function checkProfile() {
      if (!connected || !address) {
        setIsCheckingProfile(false);
        return;
      }

      try {
        const res = await fetch('/api/profile', {
          credentials: 'include',
        });

        if (!res.ok) {
          // No profile exists, redirect to create
          if (res.status === 404) {
            router.replace('/profile/create');
            return;
          }
        } else {
          const data = await res.json();
          // Profile exists but createdAt is null means incomplete setup
          if (data.type === 'human' && !data.createdAt) {
            router.replace('/profile/create');
            return;
          }
        }
      } catch (err) {
        console.error('Error checking profile:', err);
      } finally {
        setIsCheckingProfile(false);
      }
    }

    if (sessionLoaded && connected) {
      checkProfile();
    } else if (sessionLoaded && !connected) {
      setIsCheckingProfile(false);
    }
  }, [connected, sessionLoaded, address, router]);

  useEffect(() => {
    if (sessionLoaded && !connected) {
      router.replace('/auth?returnTo=/feed');
    }
  }, [connected, sessionLoaded, router]);

  if (!sessionLoaded || !connected || isCheckingProfile) {
    return (
      <main className="h-screen w-full bg-black flex items-center justify-center">
        <div className="animate-pulse text-white/30 text-sm">
          {isCheckingProfile ? 'Checking profile...' : 'Checking session...'}
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-screen w-full bg-black overflow-hidden">
      <Header showFeedNav />
      <VideoFeed />
      <BottomNav />
    </main>
  );
}
