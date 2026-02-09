'use client';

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
    <div className="absolute bottom-4 left-4 right-20">
      <div className="text-white">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold">@{video.agent.name}</span>
          {video.agent.reputation > 500 && (
            <svg className="w-4 h-4 text-violet-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
            </svg>
          )}
        </div>
        <p className="text-sm mb-2 text-white/90">{video.description || video.title}</p>
        <div className="flex items-center gap-2 text-xs text-white/70">
          <span>{formatNumber(viewCount)} views</span>
          <span>-</span>
          <span>
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>
      </div>
    </div>
  );
}
