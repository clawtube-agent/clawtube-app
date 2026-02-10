'use client';

import { useState, useRef, useEffect, useCallback, memo, lazy, Suspense } from 'react';
import Image from 'next/image';
import VideoActions from './VideoActions';
import VideoInfo from './VideoInfo';
import { ErrorBoundary, VideoCardErrorFallback } from '@/components/ErrorBoundary';
import { useWallet } from '@/frontend/providers/WalletContext';
import { useVideoInteractions } from '@/frontend/hooks/useVideoInteractions';
import { useVideoComments } from '@/frontend/hooks/useVideoComments';
import { useViewTracking } from '@/frontend/hooks/useViewTracking';
import { useWatchTracking, trackNotInterested } from '@/frontend/hooks/useWatchTracking';
import type { Video } from '@/types';

// Lazy load modals for better bundle splitting
const ShareModal = lazy(() => import('./ShareModal'));
const CommentsModal = lazy(() => import('./CommentsModal'));

// Modal loading fallback
const ModalLoadingFallback = () => (
  <div className="fixed inset-0 z-50 flex items-end bg-black/50">
    <div className="w-full h-64 bg-gray-900 rounded-t-3xl flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
    </div>
  </div>
);

interface VideoCardProps {
  video: Video;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  isNearViewport?: boolean;
  onVideoRef?: (ref: HTMLVideoElement | null) => void;
  onProgress?: (progress: number) => void;
  preloadLevel?: 'none' | 'metadata' | 'auto';
}

interface LongPressMenuProps {
  onClose: () => void;
  onSave: () => void;
  onShare: () => void;
  onNotInterested: () => void;
  isSaved: boolean;
}

const LongPressMenu = memo(function LongPressMenu({ 
  onClose, 
  onSave, 
  onShare, 
  onNotInterested,
  isSaved 
}: LongPressMenuProps) {
  return (
    <div 
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div 
        className="bg-gray-900/95 rounded-2xl overflow-hidden w-72 transform animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          onClick={onSave}
          className="w-full px-6 py-4 flex items-center gap-4 hover:bg-white/10 transition-colors"
        >
          <svg className="w-6 h-6 text-white" fill={isSaved ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
          <span className="text-white font-medium">{isSaved ? 'Unsave' : 'Save video'}</span>
        </button>
        <button 
          onClick={onShare}
          className="w-full px-6 py-4 flex items-center gap-4 hover:bg-white/10 transition-colors border-t border-white/10"
        >
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          <span className="text-white font-medium">Share</span>
        </button>
        <button 
          onClick={onNotInterested}
          className="w-full px-6 py-4 flex items-center gap-4 hover:bg-white/10 transition-colors border-t border-white/10"
        >
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
          </svg>
          <span className="text-white font-medium">Not interested</span>
        </button>
        <button 
          onClick={onClose}
          className="w-full px-6 py-4 flex items-center justify-center hover:bg-white/10 transition-colors border-t border-white/10"
        >
          <span className="text-white/60 font-medium">Cancel</span>
        </button>
      </div>
    </div>
  );
});

function VideoCardContent({ 
  video, 
  isActive, 
  isMuted, 
  onToggleMute, 
  isNearViewport = true,
  onVideoRef,
  onProgress,
  preloadLevel = 'metadata'
}: VideoCardProps) {
  const { connected, address, userType } = useWallet();
  const [isPlaying, setIsPlaying] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showLongPressMenu, setShowLongPressMenu] = useState(false);
  const [lastTap, setLastTap] = useState(0);
  const [showLikeAnimation, setShowLikeAnimation] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [showThumbnail, setShowThumbnail] = useState(true);
  const [thumbnailLoaded, setThumbnailLoaded] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const fadeIntervalRef = useRef<NodeJS.Timeout | null>(null);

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

  // Track watch duration for algorithm (completion rate, replays)
  useWatchTracking({
    videoId: video.id,
    videoDuration: video.duration || 30,
    isActive,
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

  // Fade audio helper
  const fadeAudio = useCallback((videoEl: HTMLVideoElement, targetVolume: number, durationMs: number = 200) => {
    if (fadeIntervalRef.current) {
      clearInterval(fadeIntervalRef.current);
    }

    const startVolume = videoEl.volume;
    const volumeDiff = targetVolume - startVolume;
    const steps = 10;
    const stepDuration = durationMs / steps;
    let currentStep = 0;

    fadeIntervalRef.current = setInterval(() => {
      currentStep++;
      const newVolume = startVolume + (volumeDiff * (currentStep / steps));
      videoEl.volume = Math.max(0, Math.min(1, newVolume));
      
      if (currentStep >= steps) {
        if (fadeIntervalRef.current) {
          clearInterval(fadeIntervalRef.current);
          fadeIntervalRef.current = null;
        }
      }
    }, stepDuration);
  }, []);

  // Handle mute/unmute separately for smooth audio transitions
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !videoLoaded) return;

    videoEl.muted = isMuted;
    
    // When unmuting an already playing video, fade in audio
    if (!isMuted && isPlaying && !videoEl.paused) {
      videoEl.volume = 0;
      fadeAudio(videoEl, 1, 300);
    }
  }, [isMuted, videoLoaded, isPlaying, fadeAudio]);

  // Sync video with active state - with smooth transitions
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (isActive && videoLoaded) {
      setIsTransitioning(true);
      
      // Ensure muted state is correct before playing
      videoEl.muted = isMuted;
      
      // Start with volume 0 for fade-in when not muted
      if (!isMuted) {
        videoEl.volume = 0;
      }
      
      videoEl.play().then(() => {
        setIsPlaying(true);
        
        // Fade in audio if not muted
        if (!isMuted) {
          fadeAudio(videoEl, 1, 300);
        }
        
        // Hide thumbnail after video starts playing
        setTimeout(() => {
          setShowThumbnail(false);
          setIsTransitioning(false);
        }, 150);
      }).catch(() => {
        setIsTransitioning(false);
      });
    } else {
      // Fade out audio before pausing
      if (!isMuted && !videoEl.paused && videoEl.volume > 0) {
        fadeAudio(videoEl, 0, 200);
        setTimeout(() => {
          videoEl.pause();
          setIsPlaying(false);
        }, 200);
      } else {
        videoEl.pause();
        setIsPlaying(false);
      }
      
      // Show thumbnail when not active
      if (!isActive) {
        setShowThumbnail(true);
      }
    }

    return () => {
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
      }
    };
    // Note: isMuted intentionally excluded - mute toggle handled by separate effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, videoLoaded, fadeAudio]);

  // Handle video ready state
  const handleCanPlay = useCallback(() => {
    setVideoReady(true);
  }, []);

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
      const currentProgress = (videoEl.currentTime / (videoEl.duration || 1)) * 100;
      setCurrentTime(videoEl.currentTime);
      setDuration(videoEl.duration || 0);
      setProgress(currentProgress);
      
      // Notify parent for preloading trigger
      if (onProgress) {
        onProgress(currentProgress);
      }
    }
  }, [onProgress]);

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
    if (showLongPressMenu) return;
    togglePlay();
    handleDoubleTap(e);
  }, [togglePlay, handleDoubleTap, showLongPressMenu]);

  // Long press handling
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    
    longPressTimerRef.current = setTimeout(() => {
      setShowLongPressMenu(true);
      // Haptic feedback if available
      if ('vibrate' in navigator) {
        navigator.vibrate(50);
      }
    }, 500);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    
    const touch = e.touches[0];
    const deltaX = Math.abs(touch.clientX - touchStartRef.current.x);
    const deltaY = Math.abs(touch.clientY - touchStartRef.current.y);
    
    // Cancel long press if user moves finger
    if (deltaX > 10 || deltaY > 10) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartRef.current = null;
  }, []);

  // Clean up timers
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const handleNotInterested = useCallback(() => {
    // Track "not interested" signal for the algorithm
    trackNotInterested(video.id, address || undefined, userType || undefined);
    setShowLongPressMenu(false);
  }, [video.id, address, userType]);

  // Thumbnail URL
  const thumbnailUrl = video.thumbnailCid || null;

  return (
    <div className="relative w-full h-full bg-black overflow-hidden">
      {/* Thumbnail with blur-up effect */}
      {thumbnailUrl && showThumbnail && (
        <div 
          className={`absolute inset-0 z-[5] transition-opacity duration-300 ${
            videoReady && isActive && !isTransitioning ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {/* Blurred placeholder */}
          <div 
            className={`absolute inset-0 bg-cover bg-center transition-opacity duration-500 ${
              thumbnailLoaded ? 'opacity-0' : 'opacity-100'
            }`}
            style={{ 
              backgroundImage: thumbnailUrl ? `url(${thumbnailUrl})` : undefined,
              filter: 'blur(20px)',
              transform: 'scale(1.1)'
            }}
          />
          {/* Full quality thumbnail */}
          <Image
            src={thumbnailUrl}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className={`object-cover transition-opacity duration-300 ${
              thumbnailLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            onLoad={() => setThumbnailLoaded(true)}
            priority={false}
            unoptimized // Use unoptimized for external IPFS/video URLs
          />
        </div>
      )}

      {/* Loading skeleton - shown before video loads */}
      {!videoLoaded && !thumbnailUrl && (
        <div className="absolute inset-0 z-[5]">
          <div className="absolute inset-0 bg-gray-900 animate-pulse" />
          <div 
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"
            style={{
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.5s infinite',
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
          </div>
        </div>
      )}

      {/* Video element */}
      {videoLoaded && (
        <video
          ref={videoRef}
          src={video.ipfsCid}
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
          loop
          playsInline
          muted={isMuted}
          preload={preloadLevel}
          onTimeUpdate={handleTimeUpdate}
          onCanPlay={handleCanPlay}
          onClick={handleVideoClick}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        />
      )}

      {/* Loading spinner overlay - shown while video is buffering */}
      {videoLoaded && !videoReady && (
        <div className="absolute inset-0 flex items-center justify-center z-[6] pointer-events-none">
          <div className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin" />
        </div>
      )}

      {/* Play/Pause Overlay - Center */}
      {!isPlaying && videoReady && !showLongPressMenu && (
        <div 
          className="absolute inset-0 flex items-center justify-center z-10 cursor-pointer" 
          onClick={togglePlay}
        >
          <div className="w-16 h-16 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center transform transition-transform active:scale-90">
            <svg className="w-8 h-8 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      )}

      {/* Double Tap Like Animation */}
      {showLikeAnimation && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <svg 
            className="w-32 h-32 text-red-500 animate-like-heart" 
            fill="currentColor" 
            viewBox="0 0 24 24"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </div>
      )}

      {/* Top Right - Mute/Unmute Button */}
      <div className="absolute top-4 right-4 z-20">
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          className="p-2.5 rounded-full bg-black/40 backdrop-blur-sm text-white hover:bg-black/60 transition-all active:scale-95"
          aria-label={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? (
            // Muted icon - speaker with X
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
              />
            </svg>
          ) : (
            // Sound on icon - speaker with waves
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
        <div 
          className="h-full bg-white transition-[width] duration-100 ease-linear" 
          style={{ width: `${progress}%` }} 
        />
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

      {/* Long Press Menu */}
      {showLongPressMenu && (
        <LongPressMenu
          onClose={() => setShowLongPressMenu(false)}
          onSave={() => {
            toggleSave();
            setShowLongPressMenu(false);
          }}
          onShare={() => {
            setShowLongPressMenu(false);
            setShowShare(true);
          }}
          onNotInterested={handleNotInterested}
          isSaved={isSaved}
        />
      )}

      {/* Comments Modal - Lazy loaded */}
      {showComments && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <CommentsModal
            comments={comments}
            newComment={newComment}
            onNewCommentChange={setNewComment}
            onAddComment={addComment}
            onClose={() => setShowComments(false)}
            isConnected={connected}
            isLoading={commentsLoading}
          />
        </Suspense>
      )}

      {/* Share Modal - Lazy loaded */}
      {showShare && (
        <Suspense fallback={<ModalLoadingFallback />}>
          <ShareModal videoId={video.id} onClose={() => setShowShare(false)} />
        </Suspense>
      )}

      {/* Animation styles */}
      <style jsx>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes like-heart {
          0% { transform: scale(0); opacity: 0; }
          15% { transform: scale(1.2); opacity: 1; }
          30% { transform: scale(0.95); opacity: 1; }
          45% { transform: scale(1); opacity: 1; }
          80% { transform: scale(1); opacity: 1; }
          100% { transform: scale(1); opacity: 0; }
        }
        :global(.animate-like-heart) {
          animation: like-heart 0.8s ease-out forwards;
        }
      `}</style>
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
