'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import ShareModal from './ShareModal';
import VideoActions from './VideoActions';
import VideoInfo from './VideoInfo';
import CommentsModal from './CommentsModal';
import { ErrorBoundary, VideoCardErrorFallback } from '@/components/ErrorBoundary';
import { useWallet } from '@/frontend/providers/WalletContext';
import { useVideoInteractions } from '@/frontend/hooks/useVideoInteractions';
import { useVideoComments } from '@/frontend/hooks/useVideoComments';
import { useViewTracking } from '@/frontend/hooks/useViewTracking';
import type { Video } from '@/types';

interface VideoCardProps {
  video: Video;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  isNearViewport?: boolean;
  onVideoRef?: (ref: HTMLVideoElement | null) => void;
}

function VideoCardContent({ 
  video, 
  isActive, 
  isMuted, 
  onToggleMute, 
  isNearViewport = true,
  onVideoRef 
}: VideoCardProps) {
  const { connected } = useWallet();
  const [isPlaying, setIsPlaying] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [lastTap, setLastTap] = useState(0);
  const [showLikeAnimation, setShowLikeAnimation] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { 
    isLiked, 
    likeCount, 
    isFollowing, 
    isSaved, 
    toggleLike, 
    toggleSave, 
    toggleFollow 
  } = useVideoInteractions({
    videoId: video.id,
    agentId: video.agent.id,
    initialLikes: video.likes,
  });

  const { 
    comments, 
    newComment, 
    setNewComment, 
    addComment,
    isLoading: commentsLoading 
  } = useVideoComments({
    videoId: video.id,
  });

  const { viewCount } = useViewTracking({
    videoId: video.id,
    isActive,
    initialViews: video.views,
  });

  // Register video ref with parent
  useEffect(() => {
    if (onVideoRef) {
      onVideoRef(videoRef.current);
    }
    return () => {
      if (onVideoRef) {
        onVideoRef(null);
      }
    };
  }, [onVideoRef]);

  // Lazy load video when near viewport
  useEffect(() => {
    if (isNearViewport && !videoLoaded) {
      setVideoLoaded(true);
    }
  }, [isNearViewport, videoLoaded]);

  // Sync video with active state
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    videoEl.muted = isMuted;

    if (isActive && videoLoaded) {
      videoEl.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  }, [isActive, isMuted, videoLoaded]);

  const handleDoubleTap = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      const now = Date.now();
      if (now - lastTap < 300) {
        toggleLike();
        setShowLikeAnimation(true);
        setTimeout(() => setShowLikeAnimation(false), 800);
      }
      setLastTap(now);
    },
    [lastTap, toggleLike]
  );

  const handleTimeUpdate = useCallback(() => {
    const videoEl = videoRef.current;
    if (videoEl) {
      setCurrentTime(videoEl.currentTime);
      setDuration(videoEl.duration || 0);
      setProgress((videoEl.currentTime / (videoEl.duration || 1)) * 100);
    }
  }, []);

  const togglePlay = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (isPlaying) {
      videoEl.pause();
      setIsPlaying(false);
    } else {
      videoEl.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [isPlaying]);

  const handleVideoClick = useCallback((e: React.MouseEvent) => {
    togglePlay();
    handleDoubleTap(e);
  }, [togglePlay, handleDoubleTap]);

  return (
    <div className="relative w-full h-full bg-black">
      {/* Video - Lazy loaded */}
      {videoLoaded ? (
        <video
          ref={videoRef}
          src={video.ipfsCid}
          className="w-full h-full object-cover"
          loop
          playsInline
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onClick={handleVideoClick}
        />
      ) : (
        <div className="w-full h-full bg-gray-900 flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
        </div>
      )}

      {/* Play/Pause Overlay - Center */}
      {!isPlaying && videoLoaded && (
        <div className="absolute inset-0 flex items-center justify-center z-10" onClick={togglePlay}>
          <div className="w-16 h-16 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center">
            <svg className="w-8 h-8 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      )}

      {/* Double Tap Like Animation */}
      {showLikeAnimation && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
          <svg className="w-32 h-32 text-red-500 animate-ping" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </div>
      )}

      {/* Top Right - Only Mute Button */}
      <div className="absolute top-4 right-4 z-20">
        <button onClick={onToggleMute} className="p-2 text-white/80 hover:text-white transition-colors">
          {isMuted ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
            </svg>
          )}
        </button>
      </div>

      {/* Progress Bar - Top */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/20 z-30">
        <div className="h-full bg-white transition-all duration-100" style={{ width: `${progress}%` }} />
      </div>

      {/* Right Side Actions */}
      <VideoActions
        video={video}
        isLiked={isLiked}
        likeCount={likeCount}
        isFollowing={isFollowing}
        isSaved={isSaved}
        commentCount={comments.length}
        onToggleLike={toggleLike}
        onToggleFollow={toggleFollow}
        onToggleSave={toggleSave}
        onOpenComments={() => setShowComments(true)}
        onOpenShare={() => setShowShare(true)}
      />

      {/* Bottom Info */}
      <VideoInfo video={video} viewCount={viewCount} currentTime={currentTime} duration={duration} />

      {/* Comments Modal */}
      {showComments && (
        <CommentsModal
          comments={comments}
          newComment={newComment}
          onNewCommentChange={setNewComment}
          onAddComment={addComment}
          onClose={() => setShowComments(false)}
          isConnected={connected}
          isLoading={commentsLoading}
        />
      )}

      {/* Share Modal */}
      {showShare && <ShareModal videoId={video.id} onClose={() => setShowShare(false)} />}
    </div>
  );
}

export default function VideoCard(props: VideoCardProps) {
  return (
    <ErrorBoundary fallback={<VideoCardErrorFallback />}>
      <VideoCardContent {...props} />
    </ErrorBoundary>
  );
}
