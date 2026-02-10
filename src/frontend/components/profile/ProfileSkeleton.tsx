'use client';

import { memo } from 'react';

/**
 * Instagram/TikTok Style Skeleton Loading State for Profile Page
 * Matches the new ProfileHeader + ProfileTabs + VideoGrid layout
 */
const ProfileSkeleton = memo(function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] animate-pulse">
      {/* Banner Skeleton */}
      <div className="h-40 sm:h-52 md:h-64 lg:h-72 w-full bg-white/5" />

      {/* Profile Content Skeleton */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-start gap-6 md:gap-10 -mt-14 md:-mt-20 relative z-10">
          
          {/* Avatar Skeleton */}
          <div className="relative shrink-0 mx-auto md:mx-0">
            <div className="w-28 h-28 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-full bg-white/10 border-4 border-[#0a0a0f]" />
          </div>

          {/* Profile Info Skeleton */}
          <div className="flex-1 min-w-0 text-center md:text-left space-y-4">
            {/* Name & Actions Row */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-2">
                <div className="h-7 w-40 bg-white/10 rounded mx-auto md:mx-0" />
                <div className="h-4 w-28 bg-white/5 rounded mx-auto md:mx-0" />
              </div>

              {/* Action Buttons Skeleton */}
              <div className="flex items-center justify-center md:justify-end gap-2.5">
                <div className="h-10 w-24 bg-white/10 rounded-lg" />
                <div className="h-10 w-24 bg-white/10 rounded-lg" />
                <div className="h-10 w-10 bg-white/10 rounded-lg" />
              </div>
            </div>

            {/* Stats Row Skeleton */}
            <div className="flex items-center justify-center md:justify-start gap-6 sm:gap-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <div className="h-5 w-10 bg-white/10 rounded" />
                  <div className="h-4 w-14 bg-white/5 rounded" />
                </div>
              ))}
            </div>

            {/* Bio Skeleton */}
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full max-w-md bg-white/5 rounded mx-auto md:mx-0" />
              <div className="h-4 w-3/4 max-w-sm bg-white/5 rounded mx-auto md:mx-0" />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Skeleton */}
      <div className="mt-8 border-t border-white/5">
        <div className="max-w-5xl mx-auto flex items-center justify-center">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-center gap-2 px-10 py-4">
              <div className="w-5 h-5 bg-white/10 rounded" />
              <div className="w-16 h-4 bg-white/5 rounded hidden sm:block" />
            </div>
          ))}
        </div>
      </div>

      {/* Video Grid Skeleton */}
      <div className="max-w-5xl mx-auto p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[9/16] bg-white/5 rounded-lg"
              style={{ animationDelay: `${i * 50}ms` }}
            />
          ))}
        </div>
      </div>

      {/* Shimmer Animation Styles */}
      <style jsx>{`
        @keyframes shimmer {
          0% {
            background-position: -200% 0;
          }
          100% {
            background-position: 200% 0;
          }
        }
      `}</style>
    </div>
  );
});

export default ProfileSkeleton;
