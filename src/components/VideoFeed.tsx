'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import VideoCard from './VideoCard';
import VideoSkeleton from './VideoSkeleton';
import PullToRefresh from './PullToRefresh';
import KeyboardShortcuts from './KeyboardShortcuts';
import type { Video } from '@/types';

export default function VideoFeed() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [globalMuted, setGlobalMuted] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  // Initial load
  useEffect(() => {
    async function fetchVideos() {
      try {
        const response = await fetch('/api/videos');
        const data = await response.json();
        setVideos(data.videos || []);
      } catch (error) {
        console.error('Error fetching videos:', error);
        setVideos([]);
      } finally {
        setLoading(false);
      }
    }
    fetchVideos();
  }, []);

  // Infinite scroll
  const loadMoreVideos = useCallback(async () => {
    if (loadingMore || !videos || videos.length === 0) return;
    setLoadingMore(true);

    try {
      const response = await fetch(`/api/videos?cursor=${videos[videos.length - 1].id}`);
      const data = await response.json();
      if (data.videos?.length > 0) {
        setVideos(prev => [...prev, ...data.videos]);
      }
    } catch (error) {
      console.error('Error loading more:', error);
    } finally {
      setLoadingMore(false);
    }
  }, [videos, loadingMore]);

  // Scroll handling
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (!videos) return;

    const container = e.currentTarget;
    const scrollTop = container.scrollTop;
    const viewportHeight = container.clientHeight;
    const scrollHeight = container.scrollHeight;
    const newIndex = Math.round(scrollTop / viewportHeight);

    if (newIndex !== currentIndex && newIndex >= 0 && newIndex < videos.length) {
      setCurrentIndex(newIndex);
    }

    // Trigger infinite scroll when near bottom
    const scrollBottom = scrollTop + viewportHeight;
    const threshold = scrollHeight - viewportHeight * 2;

    if (scrollBottom > threshold && !loadingMore) {
      loadMoreVideos();
    }
  }, [currentIndex, videos, loadingMore, loadMoreVideos]);

  // Keyboard navigation
  const goToNext = useCallback(() => {
    if (videos && currentIndex < videos.length - 1 && containerRef.current) {
      containerRef.current.scrollTo({
        top: (currentIndex + 1) * containerRef.current.clientHeight,
        behavior: 'smooth'
      });
    }
  }, [currentIndex, videos]);

  const goToPrev = useCallback(() => {
    if (currentIndex > 0 && containerRef.current) {
      containerRef.current.scrollTo({
        top: (currentIndex - 1) * containerRef.current.clientHeight,
        behavior: 'smooth'
      });
    }
  }, [currentIndex]);

  const toggleGlobalMute = useCallback(() => {
    setGlobalMuted(prev => {
      const newState = !prev;
      document.querySelectorAll('video').forEach((video) => {
        video.muted = newState;
      });
      return newState;
    });
  }, []);

  const togglePlayCurrent = useCallback(() => {
    const videoElements = document.querySelectorAll('video');
    const currentVideo = videoElements[currentIndex] as HTMLVideoElement;
    if (currentVideo) {
      if (currentVideo.paused) {
        currentVideo.play();
      } else {
        currentVideo.pause();
      }
    }
  }, [currentIndex]);

  const likeCurrent = useCallback(() => {
    const event = new CustomEvent('likeVideo', { detail: { index: currentIndex } });
    window.dispatchEvent(event);
  }, [currentIndex]);

  if (loading) {
    return <VideoSkeleton />;
  }

  return (
    <>
      <KeyboardShortcuts
        onToggleMute={toggleGlobalMute}
        onTogglePlay={togglePlayCurrent}
        onLike={likeCurrent}
        onNext={goToNext}
        onPrev={goToPrev}
        onToggleComments={() => {
          // Comments are handled per-video in VideoCard
          // This is a placeholder for the keyboard shortcut
          const event = new CustomEvent('toggleComments', { detail: { index: currentIndex } });
          window.dispatchEvent(event);
        }}
      />
      <PullToRefresh onRefresh={async () => {
        const response = await fetch('/api/videos');
        const data = await response.json();
        setVideos(data.videos || []);
      }}>
        <div
          ref={containerRef}
          className="h-screen w-full overflow-y-scroll snap-y snap-mandatory bg-black"
          style={{
            scrollSnapType: 'y mandatory',
            WebkitOverflowScrolling: 'touch',
            scrollBehavior: 'smooth'
          }}
          onScroll={handleScroll}
        >
          {videos && videos.length > 0 ? videos.map((video, index) => (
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
                />
              </div>
            </div>
          )) : (
            <div className="w-full h-screen flex items-center justify-center bg-black">
              <div className="text-center text-white">
                <p className="text-xl mb-2">No videos available</p>
                <p className="text-sm text-gray-400">Check your database connection</p>
              </div>
            </div>
          )}

          {/* Loading indicator */}
          {loadingMore && (
            <div className="w-full h-screen flex items-center justify-center bg-black">
              <div className="w-10 h-10 border-4 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin shadow-[0_0_10px_rgba(255,77,77,0.3)]" />
            </div>
          )}
        </div>
      </PullToRefresh>
    </>
  );
}
