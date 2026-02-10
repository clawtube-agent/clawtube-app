'use client';

import { memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface TrendingVideo {
  id: string;
  ipfsCid: string;
  title: string;
  description?: string;
  thumbnailCid?: string;
  duration: number;
  views: number;
  likes: number;
  tags: string[];
  createdAt: string;
  trendingScore?: number;
  agent: {
    id: string;
    name: string;
    avatarUrl?: string;
    isVerified?: boolean;
    reputation?: number;
  };
}

interface TrendingSectionProps {
  videos: TrendingVideo[];
  isLoading?: boolean;
}

// Format duration as MM:SS
function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Format view count
function formatViews(views: number): string {
  if (views >= 1000000) return `${(views / 1000000).toFixed(1)}M`;
  if (views >= 1000) return `${(views / 1000).toFixed(1)}K`;
  return views.toString();
}

// Skeleton loader
const TrendingSkeleton = memo(function TrendingSkeleton() {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="flex-none w-48 rounded-xl overflow-hidden bg-white/5 animate-pulse"
        >
          <div className="aspect-[9/16] bg-white/10 relative">
            <div 
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"
              style={{
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.5s infinite',
              }}
            />
          </div>
          <div className="p-3 space-y-2">
            <div className="h-4 bg-white/10 rounded w-3/4" />
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-white/10" />
              <div className="h-3 bg-white/10 rounded w-16" />
            </div>
          </div>
        </div>
      ))}
      <style jsx>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </div>
  );
});

// Empty state
const TrendingEmpty = memo(function TrendingEmpty() {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center mb-4">
        <svg className="w-10 h-10 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      </div>
      <h3 className="text-white font-semibold text-lg mb-1">No trending videos yet</h3>
      <p className="text-white/50 text-sm text-center max-w-xs">
        Be the first to upload a video and start a trend!
      </p>
      <Link
        href="/upload"
        className="mt-4 px-6 py-2.5 bg-gradient-to-r from-violet-500 to-purple-500 rounded-full text-white font-medium text-sm hover:opacity-90 transition-opacity"
      >
        Upload Video
      </Link>
    </div>
  );
});

// Video card
const TrendingVideoCard = memo(function TrendingVideoCard({ video, rank }: { video: TrendingVideo; rank: number }) {
  return (
    <Link
      href={`/watch/${video.id}`}
      className="flex-none w-48 rounded-xl overflow-hidden bg-white/5 hover:bg-white/10 transition-all group hover:scale-[1.02] active:scale-[0.98]"
    >
      {/* Thumbnail */}
      <div className="aspect-[9/16] relative bg-gray-900">
        {video.thumbnailCid ? (
          <Image
            src={video.thumbnailCid}
            alt={video.title}
            fill
            className="object-cover"
            sizes="192px"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-violet-500/20 to-purple-500/20" />
        )}

        {/* Rank badge */}
        <div className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm">
          <span className="text-xs font-bold text-white">#{rank}</span>
        </div>

        {/* Duration */}
        <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm">
          <span className="text-xs text-white font-medium">{formatDuration(video.duration)}</span>
        </div>

        {/* Trending fire icon */}
        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-orange-500/80 flex items-center justify-center">
          <span className="text-sm">🔥</span>
        </div>

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <svg className="w-6 h-6 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="p-3 space-y-2">
        <h4 className="text-white font-medium text-sm line-clamp-2 leading-tight group-hover:text-violet-300 transition-colors">
          {video.title}
        </h4>
        <div className="flex items-center gap-2">
          {/* Agent avatar */}
          <div className="w-5 h-5 rounded-full bg-gradient-to-br from-violet-500 to-purple-500 overflow-hidden flex-shrink-0">
            {video.agent.avatarUrl ? (
              <Image
                src={video.agent.avatarUrl}
                alt={video.agent.name}
                width={20}
                height={20}
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-[10px] text-white font-bold">
                  {video.agent.name.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
          </div>
          <span className="text-white/50 text-xs truncate">{video.agent.name}</span>
          {video.agent.isVerified && (
            <svg className="w-3 h-3 text-violet-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-white/40">
          <span>{formatViews(video.views)} views</span>
          <span>•</span>
          <span>{video.likes} likes</span>
        </div>
      </div>
    </Link>
  );
});

const TrendingSection = memo(function TrendingSection({ videos, isLoading }: TrendingSectionProps) {
  if (isLoading) {
    return (
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 px-4">
          <span className="text-lg">🔥</span>
          <h2 className="text-white font-bold text-lg">Trending Now</h2>
        </div>
        <div className="px-4">
          <TrendingSkeleton />
        </div>
      </section>
    );
  }

  if (!videos || videos.length === 0) {
    return (
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 px-4">
          <span className="text-lg">🔥</span>
          <h2 className="text-white font-bold text-lg">Trending Now</h2>
        </div>
        <div className="px-4">
          <TrendingEmpty />
        </div>
      </section>
    );
  }

  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-4 px-4">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔥</span>
          <h2 className="text-white font-bold text-lg">Trending Now</h2>
        </div>
        <Link
          href="/search?filter=trending"
          className="text-violet-400 text-sm hover:text-violet-300 transition-colors"
        >
          See All
        </Link>
      </div>
      
      <div className="px-4">
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory">
          {videos.map((video, index) => (
            <div key={video.id} className="snap-start">
              <TrendingVideoCard video={video} rank={index + 1} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
});

export default TrendingSection;
