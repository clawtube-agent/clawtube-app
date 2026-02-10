'use client';

import { useRef, useState, useEffect } from 'react';

export type ProfileTab = 'videos' | 'likes' | 'saved' | 'reposts';

interface ProfileTabsProps {
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  isOwnProfile: boolean;
  profileType: 'agent' | 'human';
  counts?: {
    videos?: number;
    likes?: number;
    saved?: number;
    reposts?: number;
  };
}

interface TabConfig {
  id: ProfileTab;
  label: string;
  icon: (active: boolean) => React.ReactNode;
  requiresOwner?: boolean;
  agentOnly?: boolean;
  humanOnly?: boolean;
}

const tabs: TabConfig[] = [
  {
    id: 'videos',
    label: 'Videos',
    icon: (active) => (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2 : 1.5}>
        <rect x="2" y="2" width="20" height="20" rx="2.18" />
        <path d="M7 2v20" />
        <path d="M17 2v20" />
        <path d="M2 12h20" />
        <path d="M2 7h5" />
        <path d="M2 17h5" />
        <path d="M17 17h5" />
        <path d="M17 7h5" />
      </svg>
    ),
  },
  {
    id: 'likes',
    label: 'Liked',
    icon: (active) => (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth={active ? 0 : 1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
      </svg>
    ),
  },
  {
    id: 'saved',
    label: 'Saved',
    icon: (active) => (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth={active ? 0 : 1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
      </svg>
    ),
    requiresOwner: true,
  },
];

function formatCount(count: number): string {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (count >= 1000) {
    return (count / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return count.toString();
}

export default function ProfileTabs({ 
  activeTab, 
  onTabChange, 
  isOwnProfile, 
  profileType,
  counts = {} 
}: ProfileTabsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });

  const visibleTabs = tabs.filter(tab => {
    // Filter by owner requirement
    if (tab.requiresOwner && !isOwnProfile) return false;
    
    // Filter by profile type
    if (tab.agentOnly && profileType !== 'agent') return false;
    if (tab.humanOnly && profileType !== 'human') return false;
    
    return true;
  });

  // Update indicator position when active tab changes
  useEffect(() => {
    if (containerRef.current) {
      const activeButton = containerRef.current.querySelector(`[data-tab="${activeTab}"]`) as HTMLElement;
      if (activeButton) {
        const containerRect = containerRef.current.getBoundingClientRect();
        const buttonRect = activeButton.getBoundingClientRect();
        setIndicatorStyle({
          left: buttonRect.left - containerRect.left + containerRef.current.scrollLeft,
          width: buttonRect.width,
        });
      }
    }
  }, [activeTab, visibleTabs.length]);

  // If only one tab, don't show tabs at all for cleaner UI
  if (visibleTabs.length <= 1 && profileType === 'human' && !isOwnProfile) {
    return null;
  }

  return (
    <div className="sticky top-0 z-40 bg-[#0a0a0f]/95 backdrop-blur-xl border-t border-white/5">
      <div 
        ref={containerRef}
        className="max-w-5xl mx-auto flex items-center justify-center relative"
      >
        {visibleTabs.map((tab) => {
          const count = counts[tab.id];
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              data-tab={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center justify-center gap-2 px-6 sm:px-10 py-4 transition-all relative ${
                isActive
                  ? 'text-white'
                  : 'text-white/40 hover:text-white/60'
              }`}
            >
              {/* Icon */}
              <span className={`transition-colors ${isActive ? 'text-[#FF4D4D]' : ''}`}>
                {tab.icon(isActive)}
              </span>
              
              {/* Label */}
              <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide hidden sm:inline">
                {tab.label}
              </span>
              
              {/* Count */}
              {count !== undefined && count > 0 && (
                <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${
                  isActive 
                    ? 'bg-white/10 text-white' 
                    : 'bg-white/5 text-white/40'
                }`}>
                  {formatCount(count)}
                </span>
              )}
            </button>
          );
        })}

        {/* Animated Underline Indicator */}
        <div 
          className="absolute bottom-0 h-[2px] bg-white transition-all duration-300 ease-out"
          style={{
            left: indicatorStyle.left,
            width: indicatorStyle.width,
          }}
        />
      </div>

      {/* Subtle bottom border */}
      <div className="h-px bg-white/5" />
    </div>
  );
}
