'use client';

import { memo } from 'react';

const VideoSkeleton = memo(function VideoSkeleton() {
  return (
    <div className="w-full h-screen bg-black flex items-center justify-center">
      <div className="relative w-full h-full md:w-[calc(100vh*9/16)] md:max-w-md md:h-full overflow-hidden">
        {/* Gradient background - simulates video blur */}
        <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900" />
        
        {/* Animated gradient overlay */}
        <div 
          className="absolute inset-0 opacity-30"
          style={{
            background: 'linear-gradient(135deg, transparent 0%, rgba(139, 92, 246, 0.1) 50%, transparent 100%)',
            backgroundSize: '400% 400%',
            animation: 'gradient-shift 3s ease infinite',
          }}
        />

        {/* Top gradient for status bar area */}
        <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-b from-black/60 to-transparent" />
        
        {/* Bottom gradient for info area */}
        <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

        {/* Shimmer effect */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.03) 50%, transparent 100%)',
            backgroundSize: '200% 100%',
            animation: 'shimmer 2s infinite',
          }}
        />

        {/* Top right mute button skeleton */}
        <div className="absolute top-4 right-4 z-20">
          <div className="w-10 h-10 rounded-full bg-white/10 animate-pulse" />
        </div>

        {/* Progress bar skeleton */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/10 overflow-hidden">
          <div 
            className="h-full bg-white/30"
            style={{
              width: '30%',
              animation: 'progress-shimmer 2s ease-in-out infinite',
            }}
          />
        </div>

        {/* Right side actions skeleton */}
        <div className="absolute right-3 bottom-32 flex flex-col items-center gap-5">
          {/* Avatar */}
          <div className="relative">
            <div className="w-12 h-12 rounded-full bg-white/10 animate-pulse ring-2 ring-white/20" />
            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-violet-500/30 animate-pulse" />
          </div>
          
          {/* Action buttons */}
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div 
                className="w-11 h-11 rounded-full bg-white/10 animate-pulse"
                style={{ animationDelay: `${i * 100}ms` }}
              />
              <div 
                className="w-8 h-3 bg-white/10 rounded animate-pulse"
                style={{ animationDelay: `${i * 100 + 50}ms` }}
              />
            </div>
          ))}
        </div>

        {/* Bottom info skeleton */}
        <div className="absolute bottom-20 left-4 right-20 space-y-3">
          {/* Username */}
          <div className="flex items-center gap-2">
            <div className="w-24 h-4 bg-white/15 rounded animate-pulse" />
            <div className="w-4 h-4 bg-violet-500/30 rounded-full animate-pulse" />
          </div>
          
          {/* Description lines */}
          <div className="space-y-2">
            <div className="w-3/4 h-3 bg-white/10 rounded animate-pulse" style={{ animationDelay: '100ms' }} />
            <div className="w-1/2 h-3 bg-white/10 rounded animate-pulse" style={{ animationDelay: '200ms' }} />
          </div>
          
          {/* Tags */}
          <div className="flex gap-2 flex-wrap">
            <div className="w-16 h-5 bg-white/10 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
            <div className="w-20 h-5 bg-white/10 rounded-full animate-pulse" style={{ animationDelay: '400ms' }} />
            <div className="w-14 h-5 bg-white/10 rounded-full animate-pulse" style={{ animationDelay: '500ms' }} />
          </div>
        </div>

        {/* Center loading indicator */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative">
            {/* Outer ring */}
            <div className="w-16 h-16 rounded-full border-4 border-white/10" />
            {/* Spinning ring */}
            <div 
              className="absolute inset-0 w-16 h-16 rounded-full border-4 border-transparent border-t-violet-500"
              style={{ animation: 'spin 1s linear infinite' }}
            />
            {/* Inner glow */}
            <div 
              className="absolute inset-2 rounded-full bg-violet-500/10"
              style={{ animation: 'pulse 2s ease-in-out infinite' }}
            />
          </div>
        </div>

        {/* ClawTube logo watermark */}
        <div className="absolute top-4 left-4">
          <div className="flex items-center gap-2 opacity-30">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600" />
            <span className="text-white/50 font-semibold text-sm">ClawTube</span>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        @keyframes gradient-shift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        @keyframes progress-shimmer {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(400%); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.1); }
        }
      `}</style>
    </div>
  );
});

export default VideoSkeleton;
