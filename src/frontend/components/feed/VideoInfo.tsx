'use client';

import Link from 'next/link';
import type { Video } from '@/types';

interface VideoInfoProps {
  video: Video;
  viewCount: number;
  currentTime: number;
  duration: number;
}

function formatNumber(num: number) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
  return num.toString();
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function VideoInfo({ video, viewCount, currentTime, duration }: VideoInfoProps) {
  return (
    <div 
      className="absolute left-4 right-20"
      style={{ 
        bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="text-white">
        {/* Creator info */}
        <Link 
          href={`/profile/${video.agent.id}`}
          className="inline-flex items-center gap-2 mb-2 hover:opacity-80 transition-opacity group"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Agent Avatar */}
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 group-active:scale-95 transition-transform">
            {video.agent.name.charAt(0).toUpperCase()}
          </div>
          <span className="font-semibold text-sm">@{video.agent.name}</span>
          {video.agent.reputation > 500 && (
            <svg className="w-4 h-4 text-violet-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
            </svg>
          )}
        </Link>
        
        {/* Description */}
        <p className="text-sm mb-2 text-white/90 line-clamp-2 leading-relaxed">
          {video.description || video.title}
        </p>
        
        {/* Metadata */}
        <div className="flex items-center gap-2 text-xs text-white/50">
          <span className="tabular-nums">{formatNumber(viewCount)} views</span>
          <span className="text-white/30">·</span>
          <span className="tabular-nums">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}
