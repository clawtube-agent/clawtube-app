'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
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
  feedType?: string;
}

// LocalStorage keys
const MUTE_PREFERENCE_KEY = 'clawtube_muted';

// SWR fetcher
const fetcher = async (url: string): Promise<VideoListResponse> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch videos');
  return res.json();
};

// Get saved mute preference
const getSavedMutePreference = (): boolean => {
  if (typeof window === 'undefined') return true;
  const saved = localStorage.getItem(MUTE_PREFERENCE_KEY);
  // Default to muted if no preference saved (autoplay policies)
  return saved === null ? true : saved === 'true';
};

// Save mute preference
const saveMutePreference = (muted: boolean): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(MUTE_PREFERENCE_KEY, String(muted));
};

function VideoFeedContent() {
  const [allVideos, setAllVideos] = useState<VideoWithAgent[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [globalMuted, setGlobalMuted] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [preloadTriggered, setPreloadTriggered] = useState<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const lastScrollTime = useRef<number>(0);
  const scrollDirection = useRef<'up' | 'down'>('down');
  const lastScrollTop = useRef<number>(0);
  const recentAgentIds = useRef<string[]>([]);

  // Load mute preference on mount
  useEffect(() => {
    setGlobalMuted(getSavedMutePreference());
  }, []);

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

  // Track recently shown agents for diversity
  const updateRecentAgents = useCallback((agentId: string) => {
    if (!recentAgentIds.current.includes(agentId)) {
      recentAgentIds.current.unshift(agentId);
      if (recentAgentIds.current.length > 10) {
        recentAgentIds.current.pop();
      }
    }
  }, []);

  // Update recent agents when video changes
  useEffect(() => {
    const currentVideo = allVideos[currentIndex];
    if (currentVideo?.agent?.id) {
      updateRecentAgents(currentVideo.agent.id);
    }
  }, [currentIndex, allVideos, updateRecentAgents]);

  // Load more videos
  const loadMoreVideos = useCallback(async () => {
    if (loadingMore || !cursor) return;
    setLoadingMore(true);

    try {
      // Pass recent agent IDs for diversity ranking
      const recentAgents = recentAgentIds.current.slice(0, 5).join(',');
      const url = `/api/videos?cursor=${cursor}${recentAgents ? `&recentAgents=${recentAgents}` : ''}`;
      const response = await fetch(url);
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

  // Progress handler for preloading - trigger when 70% through video
  const handleVideoProgress = useCallback((videoId: string, progress: number) => {
    if (progress >= 70 && !preloadTriggered.has(videoId)) {
      setPreloadTriggered(prev => new Set([...prev, videoId]));
      
      // Find this video's index and preload next 2
      const videoIndex = allVideos.findIndex(v => v.id === videoId);
      if (videoIndex >= 0) {
        // Preload next 2 videos
        for (let i = 1; i <= 2; i++) {
          const nextVideo = allVideos[videoIndex + i];
          if (nextVideo) {
            const videoEl = videoRefs.current.get(nextVideo.id);
            if (videoEl && videoEl.preload !== 'auto') {
              videoEl.preload = 'auto';
              // Start loading the video
              videoEl.load();
            }
          }
        }
        
        // Also trigger load more if near end of list
        if (videoIndex >= allVideos.length - 3 && cursor && !loadingMore) {
          loadMoreVideos();
        }
      }
    }
  }, [allVideos, preloadTriggered, cursor, loadingMore, loadMoreVideos]);

  // Scroll handler with smooth index detection
  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const container = e.currentTarget;
      if (!container) return;
      
      const { scrollTop, clientHeight, scrollHeight } = container;
      const now = Date.now();
      
      // Detect scroll direction
      if (scrollTop > lastScrollTop.current) {
        scrollDirection.current = 'down';
      } else if (scrollTop < lastScrollTop.current) {
        scrollDirection.current = 'up';
      }
      lastScrollTop.current = scrollTop;

      // Calculate current index with hysteresis to prevent flickering
      const exactPosition = scrollTop / clientHeight;
      const threshold = 0.3; // 30% threshold for changing videos
      
      let newIndex: number;
      if (scrollDirection.current === 'down') {
        newIndex = Math.floor(exactPosition + (1 - threshold));
      } else {
        newIndex = Math.floor(exactPosition + threshold);
      }
      
      newIndex = Math.max(0, Math.min(newIndex, allVideos.length - 1));
      
      if (newIndex !== currentIndex) {
        lastScrollTime.current = now;
        setCurrentIndex(newIndex);
      }

      // Trigger infinite scroll when near bottom
      const scrollBottom = scrollTop + clientHeight;
      const loadThreshold = scrollHeight - clientHeight * 2;

      if (scrollBottom > loadThreshold && !loadingMore && cursor) {
        loadMoreVideos();
      }
    },
    [allVideos.length, currentIndex, loadingMore, cursor, loadMoreVideos]
  );

  // Smooth scroll to specific index
  const scrollToIndex = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
    if (containerRef.current && index >= 0 && index < allVideos.length) {
      const targetTop = index * containerRef.current.clientHeight;
      containerRef.current.scrollTo({
        top: targetTop,
        behavior,
      });
    }
  }, [allVideos.length]);

  // Keyboard navigation
  const goToNext = useCallback(() => {
    if (currentIndex < allVideos.length - 1) {
      scrollToIndex(currentIndex + 1);
    }
  }, [currentIndex, allVideos.length, scrollToIndex]);

  const goToPrev = useCallback(() => {
    if (currentIndex > 0) {
      scrollToIndex(currentIndex - 1);
    }
  }, [currentIndex, scrollToIndex]);

  const toggleGlobalMute = useCallback(() => {
    setGlobalMuted((prev) => {
      const newState = !prev;
      saveMutePreference(newState);
      
      // Update all video elements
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
    setPreloadTriggered(new Set());
    await mutate();
  }, [mutate]);

  // Determine preload level for each video
  const getPreloadLevel = useCallback((index: number): 'none' | 'metadata' | 'auto' => {
    const distance = Math.abs(index - currentIndex);
    if (distance === 0) return 'auto'; // Current video - full preload
    if (distance === 1) return 'auto'; // Adjacent videos - full preload
    if (distance === 2) return 'metadata'; // 2 away - metadata only
    return 'none'; // Far away - don't preload
  }, [currentIndex]);

  // Check if video should be rendered
  const shouldRenderVideo = useCallback((index: number): boolean => {
    const distance = Math.abs(index - currentIndex);
    return distance <= 3; // Render videos within 3 positions
  }, [currentIndex]);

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
          className="h-screen w-full overflow-y-scroll snap-y snap-mandatory bg-black hide-scrollbar"
          style={{
            scrollSnapType: 'y mandatory',
            WebkitOverflowScrolling: 'touch',
          }}
          onScroll={handleScroll}
        >
          {allVideos.map((video, index) => {
            const isActive = index === currentIndex;
            const isNearViewport = Math.abs(index - currentIndex) <= 2;
            const preloadLevel = getPreloadLevel(index);
            const shouldRender = shouldRenderVideo(index);
            
            return (
              <div
                key={video.id}
                className="w-full h-screen snap-start snap-always flex items-center justify-center bg-black"
                style={{ scrollSnapAlign: 'start' }}
              >
                {/* 9:16 Aspect Ratio Container */}
                <div className="relative h-full w-full md:h-[90vh] md:w-auto md:aspect-[9/16] md:max-w-[calc(90vh*9/16)] bg-black overflow-hidden">
                  {shouldRender ? (
                    <VideoCard
                      video={video}
                      isActive={isActive}
                      isMuted={globalMuted}
                      onToggleMute={toggleGlobalMute}
                      isNearViewport={isNearViewport}
                      onVideoRef={(ref) => registerVideoRef(video.id, ref)}
                      onProgress={(progress) => handleVideoProgress(video.id, progress)}
                      preloadLevel={preloadLevel}
                    />
                  ) : (
                    // Placeholder for videos far from viewport
                    <div className="w-full h-full bg-gray-900 flex items-center justify-center">
                      {video.thumbnailCid ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img 
                          src={video.thumbnailCid} 
                          alt="" 
                          className="w-full h-full object-cover opacity-50"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-10 h-10 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Loading indicator */}
          {loadingMore && (
            <div className="w-full h-screen flex items-center justify-center bg-black">
              <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
                <p className="text-white/60 text-sm">Loading more videos...</p>
              </div>
            </div>
          )}
        </div>
      </PullToRefresh>

      {/* Hide scrollbar styles */}
      <style jsx global>{`
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
      `}</style>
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
