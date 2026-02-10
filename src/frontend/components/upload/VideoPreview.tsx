'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  size: number;
  type: string;
}

interface VideoPreviewProps {
  file: File;
  onVideoInfo?: (info: VideoInfo) => void;
  onRemove?: () => void;
  trimStart?: number;
  trimEnd?: number;
  onTrimChange?: (start: number, end: number) => void;
  showTrimControls?: boolean;
}

export default function VideoPreview({
  file,
  onVideoInfo,
  onRemove,
  trimStart = 0,
  trimEnd,
  onTrimChange,
  showTrimControls = false,
}: VideoPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const info: VideoInfo = {
      duration: video.duration,
      width: video.videoWidth,
      height: video.videoHeight,
      size: file.size,
      type: file.type,
    };

    setDuration(video.duration);
    onVideoInfo?.(info);
  }, [file, onVideoInfo]);

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    setCurrentTime(video.currentTime);

    // Handle trim end
    if (trimEnd && video.currentTime >= trimEnd) {
      video.currentTime = trimStart;
      if (isPlaying) video.play();
    }
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      if (video.currentTime < trimStart) {
        video.currentTime = trimStart;
      }
      video.play();
    }
    setIsPlaying(!isPlaying);
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(!isMuted);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const effectiveTrimEnd = trimEnd ?? duration;

  return (
    <div className="relative">
      {/* Video container */}
      <div 
        className="relative aspect-[9/14] max-h-[65vh] bg-black rounded-3xl overflow-hidden border border-white/10 group"
        onClick={togglePlay}
      >
        <video
          ref={videoRef}
          src={videoUrl}
          className="w-full h-full object-contain"
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          muted={isMuted}
          playsInline
          loop={!showTrimControls}
        />

        {/* Play/Pause overlay */}
        <div className={`
          absolute inset-0 flex items-center justify-center
          transition-opacity duration-300
          ${isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'}
        `}>
          <div className="w-16 h-16 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
            {isPlaying ? (
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
              </svg>
            ) : (
              <svg className="w-8 h-8 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </div>
        </div>

        {/* Controls overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
          {/* Progress bar */}
          <div className="relative h-1 bg-white/20 rounded-full mb-3 cursor-pointer">
            <div
              className="absolute inset-y-0 left-0 bg-violet-500 rounded-full"
              style={{ width: `${(currentTime / duration) * 100}%` }}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-xs text-white/70 font-mono">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              {/* Mute toggle */}
              <button
                onClick={toggleMute}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                {isMuted ? (
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Remove button */}
        {onRemove && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center hover:bg-red-500 transition-colors"
          >
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Video info bar */}
      <div className="mt-4 p-4 bg-white/5 rounded-2xl border border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm text-white/60">
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {formatTime(duration)}
            </span>
            <span className="w-1 h-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
              </svg>
              {formatFileSize(file.size)}
            </span>
          </div>
          <span className="text-xs text-white/40 uppercase font-mono">
            {file.type.split('/')[1]?.toUpperCase() || 'VIDEO'}
          </span>
        </div>
      </div>

      {/* Trim controls */}
      {showTrimControls && duration > 0 && (
        <div className="mt-4 p-4 bg-white/5 rounded-2xl border border-white/10">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-3">Trim Video</h4>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <label className="text-xs text-white/40 mb-1 block">Start</label>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.1}
                  value={trimStart}
                  onChange={(e) => onTrimChange?.(parseFloat(e.target.value), effectiveTrimEnd)}
                  className="w-full accent-violet-500"
                />
                <span className="text-xs text-white/60 font-mono">{formatTime(trimStart)}</span>
              </div>
              <div className="flex-1">
                <label className="text-xs text-white/40 mb-1 block">End</label>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.1}
                  value={effectiveTrimEnd}
                  onChange={(e) => onTrimChange?.(trimStart, parseFloat(e.target.value))}
                  className="w-full accent-violet-500"
                />
                <span className="text-xs text-white/60 font-mono">{formatTime(effectiveTrimEnd)}</span>
              </div>
            </div>
            <div className="text-center text-sm text-violet-400">
              Duration: {formatTime(effectiveTrimEnd - trimStart)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
