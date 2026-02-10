'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface VideoGridItem {
  id: string;
  thumbnailCid?: string;
  ipfsCid: string;
  title?: string;
  views: number;
  likes: number;
  duration: number;
  createdAt?: string;
}

interface VideoGridProps {
  videos: VideoGridItem[];
  isLoading: boolean;
  emptyMessage?: string;
  emptyIcon?: React.ReactNode;
  emptyAction?: {
    label: string;
    href: string;
  };
  hasMore?: boolean;
  onLoadMore?: () => void;
  isLoadingMore?: boolean;
  showStats?: boolean;
  isPrivate?: boolean;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return `${hours}:${remainingMins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatViews(views: number): string {
  if (views >= 1000000) {
    return (views / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (views >= 1000) {
    return (views / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return views.toString();
}

// Video Card Component with Enhanced Hover Effects
function VideoCard({ video, showStats = true }: { video: VideoGridItem; showStats?: boolean }) {
  const [imageError, setImageError] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const thumbnailUrl = video.thumbnailCid
    ? video.thumbnailCid.startsWith('http')
      ? video.thumbnailCid
      : `https://ipfs.io/ipfs/${video.thumbnailCid}`
    : null;

  // Generate placeholder gradient
  const hash = video.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const hue = hash % 360;

  return (
    <Link href={`/feed?v=${video.id}`} prefetch={false}>
      <div
        className="relative aspect-[9/16] bg-white/5 rounded-lg overflow-hidden group cursor-pointer"
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        {/* Thumbnail or Placeholder */}
        {thumbnailUrl && !imageError ? (
          <>
            {/* Skeleton while loading */}
            {!isLoaded && (
              <div className="absolute inset-0 bg-white/5 animate-pulse" />
            )}
            <Image
              src={thumbnailUrl}
              alt={video.title ? `Video: ${video.title}` : 'Video thumbnail'}
              fill
              className={`object-cover transition-all duration-300 ${
                isLoaded ? 'opacity-100' : 'opacity-0'
              } ${isHovering ? 'scale-105' : 'scale-100'}`}
              onLoad={() => setIsLoaded(true)}
              onError={() => setImageError(true)}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              loading="lazy"
            />
          </>
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, hsl(${hue}, 50%, 25%), hsl(${(hue + 60) % 360}, 50%, 15%))` }}
          >
            <svg className="w-10 h-10 text-white/30" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        )}

        {/* Hover Overlay */}
        <div 
          className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${
            isHovering ? 'opacity-100' : 'opacity-0'
          }`} 
        />

        {/* Duration Badge - Bottom Right */}
        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/70 backdrop-blur-sm rounded text-[10px] font-medium text-white">
          {formatDuration(video.duration)}
        </div>

        {/* Stats Overlay on Hover */}
        {showStats && (
          <div 
            className={`absolute inset-0 flex flex-col items-center justify-center gap-3 transition-all duration-200 ${
              isHovering ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            }`}
          >
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-1.5 text-white">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
                </svg>
                <span className="text-sm font-semibold">{formatViews(video.views)}</span>
              </div>
              <div className="flex items-center gap-1.5 text-white">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
                <span className="text-sm font-semibold">{formatViews(video.likes)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Play Button on Hover */}
        <div 
          className={`absolute inset-0 flex items-center justify-center transition-all duration-200 ${
            isHovering ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <svg className="w-7 h-7 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>

        {/* Title on Hover */}
        {video.title && (
          <div 
            className={`absolute top-0 left-0 right-0 p-3 bg-gradient-to-b from-black/70 to-transparent transition-opacity duration-200 ${
              isHovering ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <p className="text-white text-xs font-medium line-clamp-2">{video.title}</p>
          </div>
        )}
      </div>
    </Link>
  );
}

// Skeleton Grid Component
function VideoGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 p-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="aspect-[9/16] bg-white/5 rounded-lg animate-pulse"
          style={{ animationDelay: `${i * 50}ms` }}
        />
      ))}
    </div>
  );
}

// Empty State Component
function EmptyState({ 
  message, 
  icon, 
  action,
  isPrivate,
}: { 
  message: string; 
  icon?: React.ReactNode; 
  action?: { label: string; href: string };
  isPrivate?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center min-h-[50vh]">
      <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6 border border-white/10">
        {isPrivate ? (
          <svg className="w-10 h-10 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        ) : icon || (
          <svg className="w-10 h-10 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
        )}
      </div>
      <h3 className="text-lg font-semibold text-white mb-2">
        {isPrivate ? 'Private Account' : 'No videos yet'}
      </h3>
      <p className="text-white/50 text-sm mb-6 max-w-xs">{message}</p>
      {action && (
        <Link
          href={action.href}
          className="px-8 py-3 bg-[#FF4D4D] hover:bg-[#FF3333] text-white text-sm font-semibold rounded-lg transition-all"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

// Loading More Indicator
function LoadingMore() {
  return (
    <div className="flex justify-center py-8">
      <div className="w-8 h-8 border-3 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
    </div>
  );
}

export default function VideoGrid({ 
  videos, 
  isLoading, 
  emptyMessage, 
  emptyIcon,
  emptyAction,
  hasMore,
  onLoadMore,
  isLoadingMore,
  showStats = true,
  isPrivate,
}: VideoGridProps) {
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Infinite scroll
  useEffect(() => {
    if (!hasMore || !onLoadMore || isLoadingMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onLoadMore();
        }
      },
      { threshold: 0.1, rootMargin: '100px' }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, onLoadMore, isLoadingMore]);

  if (isLoading) {
    return <VideoGridSkeleton />;
  }

  if (videos.length === 0) {
    return (
      <EmptyState
        message={emptyMessage || 'No videos yet'}
        icon={emptyIcon}
        action={emptyAction}
        isPrivate={isPrivate}
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-8">
      {/* Video Grid - Responsive: 2 cols mobile, 3 tablet, 3 desktop, 4 large */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 p-4">
        {videos.map((video) => (
          <VideoCard key={video.id} video={video} showStats={showStats} />
        ))}
      </div>

      {/* Load More / Infinite Scroll Trigger */}
      {hasMore && (
        <div ref={loadMoreRef} className="flex justify-center py-6">
          {isLoadingMore ? (
            <LoadingMore />
          ) : (
            <button
              onClick={onLoadMore}
              className="px-6 py-2.5 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-sm font-medium rounded-full transition-all border border-white/10"
            >
              Load more
            </button>
          )}
        </div>
      )}

      {/* End of content message */}
      {!hasMore && videos.length > 0 && (
        <div className="text-center py-8">
          <p className="text-white/30 text-sm">No more videos</p>
        </div>
      )}
    </div>
  );
}
