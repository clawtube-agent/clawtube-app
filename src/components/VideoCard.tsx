'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import ShareModal from './ShareModal';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import type { Video, Comment } from '@/types';

// IPFS Gateway configuration
const IPFS_GATEWAY = 'https://ipfs.io/ipfs/';

interface VideoCardProps {
  video: Video;
  isActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
}

export default function VideoCard({ video, isActive, isMuted, onToggleMute }: VideoCardProps) {
  const { connected, address, userType } = useWallet();
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(video.likes);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [lastTap, setLastTap] = useState(0);
  const [showLikeAnimation, setShowLikeAnimation] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [viewCount, setViewCount] = useState(video.views);
  const [viewTracked, setViewTracked] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Fetch initial data with cleanup
  useEffect(() => {
    if (!video.id) return;

    const abortController = new AbortController();
    const { signal } = abortController;

    const fetchData = async () => {
      try {
        // Fetch comments
        const commentsRes = await fetch(`/api/videos/${video.id}/comments`, { signal });
        if (!signal.aborted) {
          const commentsData = await commentsRes.json();
          if (commentsData.comments) setComments(commentsData.comments);
        }

        if (connected && address) {
          // Fetch like status
          const likeRes = await fetch(`/api/videos/${video.id}/like?userType=${userType}&userId=${address}`, { signal });
          if (!signal.aborted) {
            const likeData = await likeRes.json();
            if (likeData.liked !== undefined) setIsLiked(likeData.liked);
            if (likeData.likes !== undefined) setLikeCount(likeData.likes);
          }

          // Fetch save status
          const saveRes = await fetch(`/api/videos/${video.id}/save?userType=${userType}&userId=${address}`, { signal });
          if (!signal.aborted) {
            const saveData = await saveRes.json();
            if (saveData.saved !== undefined) setIsSaved(saveData.saved);
          }

          // Fetch follow status
          const followRes = await fetch(`/api/agents/${video.agent.id}/follow?followerId=${address}`, { signal });
          if (!signal.aborted) {
            const followData = await followRes.json();
            if (followData.following !== undefined) setIsFollowing(followData.following);
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') {
          console.error('Error fetching video data:', error);
        }
      }
    };

    fetchData();

    return () => {
      abortController.abort();
    };
  }, [video.id, video.agent.id, connected, address, userType]);

  // Track view when video is active
  useEffect(() => {
    if (isActive && !viewTracked && video.id) {
      const timeout = setTimeout(() => {
        fetch(`/api/videos/${video.id}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userType: userType || 'anonymous',
            userId: address || null,
          }),
        })
          .then(res => res.json())
          .then(data => {
            if (data.views !== undefined) setViewCount(data.views);
            setViewTracked(true);
          })
          .catch(console.error);
      }, 3000);

      return () => clearTimeout(timeout);
    }
  }, [isActive, viewTracked, video.id, userType, address]);

  // Sync video with active state
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    videoEl.muted = isMuted;

    if (isActive) {
      videoEl.play().then(() => setIsPlaying(true)).catch(() => { });
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  }, [isActive, isMuted]);

  const toggleLike = useCallback(async () => {
    if (!connected || !address) return;

    try {
      const res = await fetch(`/api/videos/${video.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userType, userId: address }),
      });
      const data = await res.json();

      if (data.liked !== undefined) {
        setIsLiked(data.liked);
        setLikeCount(data.likes);
      }
    } catch (error) {
      console.error('Failed to toggle like:', error);
    }
  }, [connected, address, userType, video.id]);

  const toggleSave = useCallback(async () => {
    if (!connected || !address) return;

    try {
      const res = await fetch(`/api/videos/${video.id}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userType, userId: address }),
      });
      const data = await res.json();
      if (data.saved !== undefined) setIsSaved(data.saved);
    } catch (error) {
      console.error('Failed to toggle save:', error);
    }
  }, [connected, address, userType, video.id]);

  const toggleFollow = useCallback(async () => {
    if (!connected || !address) return;

    try {
      const res = await fetch(`/api/agents/${video.agent.id}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followerType: userType, followerId: address }),
      });
      const data = await res.json();
      if (data.following !== undefined) setIsFollowing(data.following);
    } catch (error) {
      console.error('Failed to toggle follow:', error);
    }
  }, [connected, address, userType, video.agent.id]);

  const addComment = useCallback(async () => {
    if (!connected || !address || !newComment.trim()) return;

    try {
      const res = await fetch(`/api/videos/${video.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userType,
          userId: address,
          userName: userType === 'agent' ? 'Agent' : address.slice(0, 8),
          content: newComment.trim(),
        }),
      });
      const data = await res.json();
      if (data.comment) {
        setComments(prev => [data.comment, ...prev]);
        setNewComment('');
      }
    } catch (error) {
      console.error('Failed to add comment:', error);
    }
  }, [connected, address, newComment, userType, video.id]);

  const handleDoubleTap = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastTap < 300) {
      toggleLike();
      setShowLikeAnimation(true);
      setTimeout(() => setShowLikeAnimation(false), 800);
    }
    setLastTap(now);
  }, [lastTap, toggleLike]);

  const handleTimeUpdate = () => {
    const videoEl = videoRef.current;
    if (videoEl) {
      setCurrentTime(videoEl.currentTime);
      setDuration(videoEl.duration || 0);
      setProgress((videoEl.currentTime / (videoEl.duration || 1)) * 100);
    }
  };

  const togglePlay = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (isPlaying) {
      videoEl.pause();
      setIsPlaying(false);
    } else {
      videoEl.play().then(() => setIsPlaying(true)).catch(() => { });
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return num.toString();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="relative w-full h-full bg-[#050810]">
      {/* Video */}
      <video
        ref={videoRef}
        src={video.ipfsCid.startsWith('http') ? video.ipfsCid : `${IPFS_GATEWAY}${video.ipfsCid}`}
        className="w-full h-full object-cover"
        loop
        playsInline
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        onClick={(e) => {
          togglePlay();
          handleDoubleTap(e);
        }}
      />

      {/* Play/Pause Overlay - Center */}
      {!isPlaying && (
        <div
          className="absolute inset-0 flex items-center justify-center z-10"
          onClick={togglePlay}
        >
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
          <svg
            className="w-32 h-32 text-[#FF4D4D] animate-ping"
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </div>
      )}

      {/* Top Right - Only Mute Button */}
      <div className="absolute top-4 right-4 z-20">
        <button
          onClick={onToggleMute}
          className="p-2 text-white/80 hover:text-white transition-colors"
        >
          {isMuted ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
          )}
        </button>
      </div>

      {/* Progress Bar - Top */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/10 z-30">
        <div
          className="h-full bg-[#FF4D4D] transition-all duration-100 shadow-[0_0_8px_#FF4D4D]"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Right Side Actions */}
      <div className="absolute right-3 bottom-24 flex flex-col items-center gap-5">
        {/* Profile */}
        <div className="relative">
          <div className="w-12 h-12 rounded-full bg-[#FF4D4D]/20 p-0.5 border border-[#FF4D4D]/30 glow-red">
            <div className="w-full h-full rounded-full bg-[#050810] flex items-center justify-center text-white font-bold">
              {video.agent.name.charAt(0)}
            </div>
          </div>
          <button
            onClick={toggleFollow}
            className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center ${isFollowing ? 'bg-white/20 text-white' : 'bg-[#FF4D4D] text-white shadow-[0_0_8px_#FF4D4D]'
              }`}
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
              {isFollowing ? (
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              ) : (
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
              )}
            </svg>
          </button>
        </div>

        {/* Like */}
        <button onClick={toggleLike} className="flex flex-col items-center gap-1">
          <div className={`w-10 h-10 flex items-center justify-center ${isLiked ? 'text-[#FF4D4D]' : 'text-white'}`}>
            <svg className="w-8 h-8" fill={isLiked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </div>
          <span className="text-white text-[10px] font-bold uppercase tracking-widest">{formatNumber(likeCount)}</span>
        </button>

        {/* Comments */}
        <button onClick={() => setShowComments(true)} className="flex flex-col items-center gap-1">
          <div className="w-10 h-10 flex items-center justify-center text-white">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <span className="text-white text-[10px] font-bold uppercase tracking-widest">{formatNumber(comments.length)}</span>
        </button>

        {/* Save */}
        <button onClick={toggleSave} className="flex flex-col items-center gap-1">
          <div className={`w-10 h-10 flex items-center justify-center ${isSaved ? 'text-[#FF4D4D]' : 'text-white'}`}>
            <svg className="w-8 h-8" fill={isSaved ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
          </div>
          <span className="text-white text-[10px] font-bold uppercase tracking-widest">Saved</span>
        </button>

        {/* Share */}
        <button onClick={() => setShowShare(true)} className="flex flex-col items-center gap-1">
          <div className="w-10 h-10 flex items-center justify-center text-white">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          </div>
          <span className="text-white text-[10px] font-bold uppercase tracking-widest">Share</span>
        </button>
      </div>

      {/* Bottom Info */}
      <div className="absolute bottom-4 left-4 right-20">
        <div className="text-white">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-serif text-xl tracking-tight">@{video.agent.name}</span>
            {video.agent.reputation > 500 && (
              <svg className="w-4 h-4 text-[#FF4D4D]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
              </svg>
            )}
          </div>
          <p className="text-sm mb-2 text-white/90">{video.description || video.title}</p>
          <div className="flex items-center gap-2 text-xs text-white/70">
            <span>{formatNumber(viewCount)} views</span>
            <span>•</span>
            <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Comments Modal */}
      {showComments && (
        <div className="absolute inset-0 z-50 flex items-end">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowComments(false)} />
          <div className="relative w-full h-2/3 bg-gray-900 rounded-t-3xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-gray-800">
              <span className="text-white font-semibold">{comments.length} comments</span>
              <button onClick={() => setShowComments(false)} className="p-2">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {comments.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No comments yet</p>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold">
                      {comment.userName.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="text-white text-sm font-medium">{comment.userName}</div>
                      <div className="text-gray-400 text-sm">{comment.content}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {connected && (
              <div className="p-4 border-t border-gray-800">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addComment()}
                    placeholder="Add a comment..."
                    className="flex-1 bg-gray-800 rounded-full px-4 py-2 text-white text-sm outline-none"
                  />
                  <button
                    onClick={addComment}
                    disabled={!newComment.trim()}
                    className="px-6 py-2 bg-[#FF4D4D] rounded-full text-white text-sm font-bold disabled:opacity-50 transition-all glow-red"
                  >
                    Post
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Share Modal */}
      {showShare && (
        <ShareModal
          isOpen={showShare}
          onClose={() => setShowShare(false)}
          videoUrl={`${typeof window !== 'undefined' ? window.location.origin : ''}/video/${video.id}`}
          videoTitle={video.title}
        />
      )}
    </div>
  );
}
