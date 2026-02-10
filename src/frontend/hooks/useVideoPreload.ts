'use client';

import { useCallback, useEffect, useRef } from 'react';

interface Video {
  id: string;
  ipfsCid: string;
  thumbnailCid?: string;
}

interface UseVideoPreloadOptions {
  videos: Video[];
  currentIndex: number;
  preloadCount?: number;
}

/**
 * Hook for intelligent video preloading
 * Preloads videos ahead of the current position and cleans up old preloads
 */
export function useVideoPreload({
  videos,
  currentIndex,
  preloadCount = 2,
}: UseVideoPreloadOptions) {
  const preloadedUrls = useRef<Set<string>>(new Set());
  const linkElements = useRef<Map<string, HTMLLinkElement>>(new Map());

  // Preload video using link rel="preload"
  const preloadVideo = useCallback((video: Video) => {
    if (preloadedUrls.current.has(video.id)) return;
    
    const url = video.ipfsCid;
    if (!url) return;

    // Create preload link
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'video';
    link.href = url;
    link.crossOrigin = 'anonymous';
    
    document.head.appendChild(link);
    linkElements.current.set(video.id, link);
    preloadedUrls.current.add(video.id);

    // Also preload thumbnail if available
    if (video.thumbnailCid) {
      const imgLink = document.createElement('link');
      imgLink.rel = 'preload';
      imgLink.as = 'image';
      imgLink.href = video.thumbnailCid;
      document.head.appendChild(imgLink);
    }
  }, []);

  // Remove preload for videos that are no longer needed
  const removePreload = useCallback((videoId: string) => {
    const link = linkElements.current.get(videoId);
    if (link && link.parentNode) {
      link.parentNode.removeChild(link);
      linkElements.current.delete(videoId);
      preloadedUrls.current.delete(videoId);
    }
  }, []);

  // Update preloads when current index changes
  useEffect(() => {
    // Preload next videos
    for (let i = 1; i <= preloadCount; i++) {
      const nextIndex = currentIndex + i;
      if (nextIndex < videos.length) {
        preloadVideo(videos[nextIndex]);
      }
    }

    // Also preload previous video for smooth back navigation
    if (currentIndex > 0) {
      preloadVideo(videos[currentIndex - 1]);
    }

    // Clean up preloads that are too far away
    const keepRange = 5; // Keep preloads within 5 positions
    videos.forEach((video, index) => {
      if (Math.abs(index - currentIndex) > keepRange) {
        removePreload(video.id);
      }
    });
  }, [currentIndex, videos, preloadCount, preloadVideo, removePreload]);

  // Cleanup on unmount
  useEffect(() => {
    const currentLinks = linkElements.current;
    const currentUrls = preloadedUrls.current;
    return () => {
      currentLinks.forEach((link) => {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      });
      currentLinks.clear();
      currentUrls.clear();
    };
  }, []);

  return {
    preloadedCount: preloadedUrls.current.size,
  };
}

/**
 * Prefetch video data for faster navigation
 */
export function prefetchVideoData(videoId: string) {
  // Prefetch video details
  fetch(`/api/videos/${videoId}`, {
    method: 'GET',
    priority: 'low' as RequestPriority,
  }).catch(() => {
    // Silently fail - prefetch is best effort
  });
}
