'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useWallet } from '@/frontend/providers/WalletContext';

interface UseWatchTrackingProps {
  videoId: string;
  videoDuration: number;  // Total video duration in seconds
  isActive: boolean;      // Whether this video is currently visible/playing
}

interface WatchSession {
  startTime: number;
  totalWatched: number;
  hasTrackedView: boolean;
  replayCount: number;
  lastTrackTime: number;
}

/**
 * Hook to track watch behavior for the recommendation algorithm.
 * 
 * Tracks:
 * - Watch duration (total time spent watching)
 * - Completion rate (% of video watched)
 * - Replays (if user watches the same video multiple times)
 * 
 * These signals are crucial for the For You feed algorithm.
 */
export function useWatchTracking({ 
  videoId, 
  videoDuration, 
  isActive 
}: UseWatchTrackingProps) {
  const { address, userType } = useWallet();
  const sessionRef = useRef<WatchSession>({
    startTime: 0,
    totalWatched: 0,
    hasTrackedView: false,
    replayCount: 0,
    lastTrackTime: 0,
  });
  const intervalRef = useRef<NodeJS.Timeout | undefined>(undefined);

  // Send watch event to API
  const sendWatchEvent = useCallback(async (
    watchDuration: number,
    isReplay: boolean = false
  ) => {
    try {
      await fetch(`/api/videos/${videoId}/watch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          watchDuration,
          videoDuration,
          isReplay,
          userType: userType || 'anonymous',
          userId: address || null,
        }),
      });
    } catch (_error) {
      // Silently fail - watch tracking is non-critical
    }
  }, [videoId, videoDuration, userType, address]);

  // Track watch time while video is active
  useEffect(() => {
    const session = sessionRef.current;

    if (isActive) {
      // Video became active - start tracking
      session.startTime = Date.now();
      
      // Check if this is a replay
      const isReplay = session.hasTrackedView;
      if (isReplay) {
        session.replayCount++;
      }

      // Track progress every 5 seconds
      intervalRef.current = setInterval(() => {
        const now = Date.now();
        const elapsed = (now - session.startTime) / 1000;
        session.totalWatched += elapsed;
        session.startTime = now;

        // Send progress update every 10 seconds of watch time
        if (session.totalWatched - session.lastTrackTime >= 10) {
          sendWatchEvent(session.totalWatched, session.replayCount > 0);
          session.lastTrackTime = session.totalWatched;
        }
      }, 5000);

    } else if (session.startTime > 0) {
      // Video became inactive - finalize tracking
      clearInterval(intervalRef.current);
      
      const elapsed = (Date.now() - session.startTime) / 1000;
      session.totalWatched += elapsed;

      // Only track if watched for at least 1 second
      if (session.totalWatched >= 1) {
        sendWatchEvent(
          session.totalWatched,
          session.replayCount > 0
        );
        session.hasTrackedView = true;
      }

      session.startTime = 0;
    }

    return () => {
      clearInterval(intervalRef.current);
    };
  }, [isActive, sendWatchEvent]);

  // Reset session when video changes
  useEffect(() => {
    sessionRef.current = {
      startTime: 0,
      totalWatched: 0,
      hasTrackedView: false,
      replayCount: 0,
      lastTrackTime: 0,
    };
  }, [videoId]);

  // Return metrics for potential UI display
  return {
    totalWatched: sessionRef.current.totalWatched,
    replayCount: sessionRef.current.replayCount,
    completionRate: Math.min(
      (sessionRef.current.totalWatched / Math.max(videoDuration, 1)) * 100,
      100
    ),
  };
}

/**
 * Track a "not interested" signal
 * This tells the algorithm to deprioritize similar content
 */
export async function trackNotInterested(
  videoId: string,
  userId?: string,
  userType?: string
): Promise<void> {
  try {
    await fetch(`/api/videos/${videoId}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'not_interested',
        userType: userType || 'anonymous',
        userId,
      }),
    });
  } catch (error) {
    console.error('Failed to track not interested:', error);
  }
}

/**
 * Track a share event
 * Shares are heavily weighted in the algorithm
 */
export async function trackShare(
  videoId: string,
  platform: string,
  userId?: string,
  userType?: string
): Promise<void> {
  try {
    await fetch(`/api/videos/${videoId}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'share',
        platform,
        userType: userType || 'anonymous',
        userId,
      }),
    });
  } catch (error) {
    console.error('Failed to track share:', error);
  }
}
