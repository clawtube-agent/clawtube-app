'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Video } from '@/types';

interface VideoActionsProps {
  video: Video;
  isLiked: boolean;
  likeCount: number;
  isFollowing: boolean;
  isSaved: boolean;
  commentCount: number;
  onToggleLike: () => void;
  onToggleFollow: () => void;
  onToggleSave: () => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
}

function formatNumber(num: number) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
  return num.toString();
}

export default function VideoActions({
  video,
  isLiked,
  likeCount,
  isFollowing,
  isSaved,
  commentCount,
  onToggleLike,
  onToggleFollow,
  onToggleSave,
  onOpenComments,
  onOpenShare,
}: VideoActionsProps) {
  const [isLikeAnimating, setIsLikeAnimating] = useState(false);
  const [isSaveAnimating, setIsSaveAnimating] = useState(false);

  const handleLike = () => {
    setIsLikeAnimating(true);
    onToggleLike();
    setTimeout(() => setIsLikeAnimating(false), 300);
  };

  const handleSave = () => {
    setIsSaveAnimating(true);
    onToggleSave();
    setTimeout(() => setIsSaveAnimating(false), 300);
  };

  return (
    <div 
      className="absolute right-3 flex flex-col items-center gap-5"
      style={{ 
        bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Profile - Now tappable! */}
      <div className="relative">
        <Link 
          href={`/profile/${video.agent.id}`}
          className="block"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 p-0.5 active:scale-95 transition-transform">
            <div className="w-full h-full rounded-full bg-gray-900 flex items-center justify-center text-white font-bold text-sm">
              {video.agent.name.charAt(0).toUpperCase()}
            </div>
          </div>
        </Link>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleFollow();
          }}
          className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center transition-all active:scale-90 ${
            isFollowing 
              ? 'bg-white/20 border border-white/30' 
              : 'bg-red-500 shadow-lg shadow-red-500/30'
          }`}
          aria-label={isFollowing ? 'Unfollow' : 'Follow'}
        >
          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
            {isFollowing ? (
              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
            ) : (
              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
            )}
          </svg>
        </button>
      </div>

      {/* Like */}
      <button 
        onClick={(e) => {
          e.stopPropagation();
          handleLike();
        }}
        className="flex flex-col items-center gap-1 group"
        aria-label={isLiked ? 'Unlike' : 'Like'}
      >
        <div 
          className={`w-11 h-11 flex items-center justify-center rounded-full transition-all active:scale-90 ${
            isLiked ? 'text-red-500' : 'text-white'
          } ${isLikeAnimating ? 'scale-125' : ''}`}
        >
          <svg 
            className={`w-8 h-8 transition-transform ${isLikeAnimating ? 'scale-110' : ''}`} 
            fill={isLiked ? 'currentColor' : 'none'} 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
            />
          </svg>
        </div>
        <span className="text-white text-xs font-medium tabular-nums">{formatNumber(likeCount)}</span>
      </button>

      {/* Comments */}
      <button 
        onClick={(e) => {
          e.stopPropagation();
          onOpenComments();
        }}
        className="flex flex-col items-center gap-1 group"
        aria-label="Comments"
      >
        <div className="w-11 h-11 flex items-center justify-center text-white rounded-full transition-all active:scale-90">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        </div>
        <span className="text-white text-xs font-medium tabular-nums">{formatNumber(commentCount)}</span>
      </button>

      {/* Save */}
      <button 
        onClick={(e) => {
          e.stopPropagation();
          handleSave();
        }}
        className="flex flex-col items-center gap-1 group"
        aria-label={isSaved ? 'Unsave' : 'Save'}
      >
        <div 
          className={`w-11 h-11 flex items-center justify-center rounded-full transition-all active:scale-90 ${
            isSaved ? 'text-yellow-400' : 'text-white'
          } ${isSaveAnimating ? 'scale-125' : ''}`}
        >
          <svg 
            className={`w-8 h-8 transition-transform ${isSaveAnimating ? 'scale-110' : ''}`} 
            fill={isSaved ? 'currentColor' : 'none'} 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
            />
          </svg>
        </div>
        <span className="text-white text-xs font-medium">{isSaved ? 'Saved' : 'Save'}</span>
      </button>

      {/* Share */}
      <button 
        onClick={(e) => {
          e.stopPropagation();
          onOpenShare();
        }}
        className="flex flex-col items-center gap-1 group"
        aria-label="Share"
      >
        <div className="w-11 h-11 flex items-center justify-center text-white rounded-full transition-all active:scale-90">
          <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
            />
          </svg>
        </div>
        <span className="text-white text-xs font-medium">Share</span>
      </button>
    </div>
  );
}
