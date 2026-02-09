'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import useSWR from 'swr';
import VideoCard from './VideoCard';
import VideoSkeleton from './VideoSkeleton';
import PullToRefresh from './PullToRefresh';
import KeyboardShortcuts from './KeyboardShortcuts';
import { ErrorBoundary, VideoFeedErrorFallback } from '@/components/ErrorBoundary';
import type { Video } from '@/types';

interface VideoWithAgent extends Video {
  agent: {
    id: string;
    name: string;
    reputation: number;
    uptimeHours?: number;
  };
}

interface VideoListResponse {
  videos: VideoWithAgent[];
  nextCursor: string | null;
}

// SWR fetcher
const fetcher = async (url: string): Promise<VideoListResponse> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch videos');
  return res.json();
};

// Throttle utility for scroll events
function useThrottle<T extends (...args: Parameters<T>) => void>(fn: T, delay: number): T {
  const lastCall = useRef<number>(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  return useCallback(
    ((...args: Parameters<T>) => {
      const now = Date.now();
      const remaining = delay - (now - lastCall.current);

      if (remaining <= 0) {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        lastCall.current = now;
        fn(...args);
      } else if (!timeoutRef.current) {
        timeoutRef.current = setTimeout(() => {
          lastCall.current = Date.now();
          timeoutRef.current = null;
          fn(...args);
        }, remaining);
      }
    }) as T,
    [fn, delay]
  );
}

function VideoFeedContent() {
  const [allVideos, setAllVideos] = useState<VideoWithAgent[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [globalMuted, setGlobalMuted] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  // Initial fetch with SWR
  const { data, error, mutate, isLoading } = useSWR<VideoListResponse>(
    '/api/videos',
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
    }
  );

  // Initialize videos from SWR data
  useEffect(() => {
    if (data?.videos) {
      setAllVideos(data.videos);
      setCursor(data.nextCursor);
    }
  }, [data]);

  // Load more videos
  const loadMoreVideos = useCallback(async () => {
    if (loadingMore || !cursor) return;
    setLoadingMore(true);

    try {
      const response = await fetch(`/api/videos?cursor=${cursor}`);
      const newData: VideoListResponse = await response.json();
      if (newData.videos?.length > 0) {
        setAllVideos((prev) => [...prev, ...newData.videos]);
        setCursor(newData.nextCursor);
      }
    } catch (err) {
      console.error('Error loading more:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, loadingMore]);

  // Debounced scroll handler
  const handleScrollDebounced = useMemo(() => {
    let lastIndex = 0;
    return (scrollTop: number, viewportHeight: number, scrollHeight: number) => {
      const newIndex = Math.round(scrollTop / viewportHeight);

      if (newIndex !== lastIndex && newIndex >= 0 && newIndex < allVideos.length) {
        lastIndex = newIndex;
        setCurrentIndex(newIndex);
      }

      // Trigger infinite scroll when near bottom
      const scrollBottom = scrollTop + viewportHeight;
      const threshold = scrollHeight - viewportHeight * 2;

      if (scrollBottom > threshold && !loadingMore && cursor) {
        loadMoreVideos();
      }
    };
  }, [allVideos.length, loadingMore, cursor, loadMoreVideos]);

  // Throttled scroll handler
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const container = e.currentTarget;
      handleScrollDebounced(container.scrollTop, container.clientHeight, container.scrollHeight);
    },
    [handleScrollDebounced]
  );

  // Use throttle for scroll events (~60fps)
  const throttledScroll = useThrottle(handleScroll, 16);

  // Keyboard navigation
  const goToNext = useCallback(() => {
    if (currentIndex < allVideos.length - 1 && containerRef.current) {
      containerRef.current.scrollTo({
        top: (currentIndex + 1) * containerRef.current.clientHeight,
        behavior: 'smooth',
      });
    }
  }, [currentIndex, allVideos.length]);

  const goToPrev = useCallback(() => {
    if (currentIndex > 0 && containerRef.current) {
      containerRef.current.scrollTo({
        top: (currentIndex - 1) * containerRef.current.clientHeight,
        behavior: 'smooth',
      });
    }
  }, [currentIndex]);

  const toggleGlobalMute = useCallback(() => {
    setGlobalMuted((prev) => {
      const newState = !prev;
      // Use refs instead of querySelectorAll for better performance
      videoRefs.current.forEach((video) => {
        video.muted = newState;
      });
      return newState;
    });
  }, []);

  const togglePlayCurrent = useCallback(() => {
    const currentVideo = allVideos[currentIndex];
    if (currentVideo) {
      const videoEl = videoRefs.current.get(currentVideo.id);
      if (videoEl) {
        if (videoEl.paused) {
          videoEl.play();
        } else {
          videoEl.pause();
        }
      }
    }
  }, [currentIndex, allVideos]);

  const likeCurrent = useCallback(() => {
    const event = new CustomEvent('likeVideo', { detail: { index: currentIndex } });
    window.dispatchEvent(event);
  }, [currentIndex]);

  // Register video ref
  const registerVideoRef = useCallback((id: string, ref: HTMLVideoElement | null) => {
    if (ref) {
      videoRefs.current.set(id, ref);
    } else {
      videoRefs.current.delete(id);
    }
  }, []);

  // Handle refresh
  const handleRefresh = useCallback(async () => {
    await mutate();
  }, [mutate]);

  if (isLoading) {
    return <VideoSkeleton />;
  }

  if (error) {
    return <VideoFeedErrorFallback />;
  }

  return (
    <>
      <KeyboardShortcuts
        onToggleMute={toggleGlobalMute}
        onTogglePlay={togglePlayCurrent}
        onLike={likeCurrent}
        onNext={goToNext}
        onPrev={goToPrev}
      />
      <PullToRefresh onRefresh={handleRefresh}>
        <div
          ref={containerRef}
          className="h-screen w-full overflow-y-scroll snap-y snap-mandatory bg-black"
          style={{
            scrollSnapType: 'y mandatory',
            WebkitOverflowScrolling: 'touch',
            scrollBehavior: 'smooth',
          }}
          onScroll={throttledScroll}
        >
          {allVideos.map((video, index) => (
            <div
              key={video.id}
              className="w-full h-screen snap-start snap-always flex items-center justify-center bg-black"
              style={{ scrollSnapAlign: 'start' }}
            >
              {/* 9:16 Aspect Ratio Container - constrained on desktop */}
              <div className="relative h-full w-full md:h-[90vh] md:w-auto md:aspect-[9/16] md:max-w-[calc(90vh*9/16)] bg-black">
                <VideoCard
                  video={video}
                  isActive={index === currentIndex}
                  isMuted={globalMuted}
                  onToggleMute={toggleGlobalMute}
                  isNearViewport={Math.abs(index - currentIndex) <= 1}
                  onVideoRef={(ref) => registerVideoRef(video.id, ref)}
                />
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {loadingMore && (
            <div className="w-full h-screen flex items-center justify-center bg-black">
              <div className="w-10 h-10 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
            </div>
          )}
        </div>
      </PullToRefresh>
    </>
  );
}

export default function VideoFeed() {
  return (
    <ErrorBoundary fallback={<VideoFeedErrorFallback />}>
      <VideoFeedContent />
    </ErrorBoundary>
  );
}
