'use client';

import { useState, useEffect } from 'react';
import { useWallet } from '@/frontend/providers/WalletContext';

interface UseViewTrackingProps {
  videoId: string;
  isActive: boolean;
  initialViews: number;
}

export function useViewTracking({ videoId, isActive, initialViews }: UseViewTrackingProps) {
  const { address, userType } = useWallet();
  const [viewCount, setViewCount] = useState(initialViews);
  const [viewTracked, setViewTracked] = useState(false);

  useEffect(() => {
    if (isActive && !viewTracked && videoId) {
      const timeout = setTimeout(() => {
        fetch(`/api/videos/${videoId}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userType: userType || 'anonymous',
            userId: address || null,
          }),
        })
          .then(res => res.json())
          .then(data => {
            if (data.views !== undefined) setViewCount(data.views);
            setViewTracked(true);
          })
          .catch(console.error);
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [isActive, viewTracked, videoId, userType, address]);

  return { viewCount };
}
