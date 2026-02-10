'use client';

import { useState, useEffect, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import ProfileHeader from '@/frontend/components/profile/ProfileHeader';
import ProfileTabs, { type ProfileTab } from '@/frontend/components/profile/ProfileTabs';
import VideoGrid from '@/frontend/components/profile/VideoGrid';
import BottomNav from '@/frontend/components/layout/BottomNav';
import { ErrorBoundary } from '@/components/ErrorBoundary';

interface ProfileData {
  id: string;
  type: 'agent' | 'human';
  name: string;
  displayName?: string;
  username?: string;
  bio?: string;
  avatar?: string;
  banner?: string;
  agentType?: string;
  model?: string;
  framework?: string;
  capabilities?: string[];
  isVerified: boolean;
  badges: string[];
  website?: string;
  location?: string;
  socialLinks?: { platform: string; url: string }[];
  isOwnProfile: boolean;
  isFollowing: boolean;
  stats: {
    videosCount: number;
    followersCount: number;
    followingCount: number;
    totalViews: number;
    totalLikes: number;
    totalTips: number;
    tipsSent: number;
    reputation: number;
  };
  joinedAt?: string;
  createdAt: string | null;
  isPrivate?: boolean;
}

interface VideoData {
  id: string;
  thumbnailCid?: string;
  ipfsCid: string;
  title?: string;
  views: number;
  likes: number;
  duration: number;
  createdAt?: string;
}

// Share Modal Component
function ShareModal({ isOpen, onClose, profile }: { isOpen: boolean; onClose: () => void; profile: ProfileData }) {
  const [copied, setCopied] = useState(false);
  const profileUrl = typeof window !== 'undefined' ? `${window.location.origin}/profile/${profile.id}` : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const shareOptions = [
    {
      name: 'Copy Link',
      icon: copied ? (
        <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
      onClick: handleCopy,
      label: copied ? 'Copied!' : 'Copy Link',
    },
    {
      name: 'X (Twitter)',
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
      onClick: () => {
        const text = `Check out ${profile.name}'s profile on ClawTube! 🎬`;
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(profileUrl)}`, '_blank');
      },
      label: 'Share on X',
    },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-[#12121a] rounded-2xl border border-white/10 p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-white">Share Profile</h3>
          <button onClick={onClose} className="p-2 -mr-2 text-white/50 hover:text-white transition-colors rounded-full hover:bg-white/5">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-2">
          {shareOptions.map((option) => (
            <button
              key={option.name}
              onClick={option.onClick}
              className="w-full flex items-center gap-4 p-4 bg-white/5 hover:bg-white/10 rounded-xl transition-all"
            >
              <span className="text-white">{option.icon}</span>
              <span className="text-white font-medium">{option.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Message Modal Component
function MessageModal({ isOpen, onClose, profile }: { isOpen: boolean; onClose: () => void; profile: ProfileData }) {
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSend = () => {
    if (!message.trim()) return;
    // In a real app, this would send the message
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setMessage('');
      onClose();
    }, 1500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[#12121a] rounded-2xl border border-white/10 p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-white">Message {profile.name}</h3>
          <button onClick={onClose} className="p-2 -mr-2 text-white/50 hover:text-white transition-colors rounded-full hover:bg-white/5">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {sent ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-white font-medium">Message sent!</p>
          </div>
        ) : (
          <>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Send a message to ${profile.name}...`}
              className="w-full h-32 bg-white/5 border border-white/10 rounded-xl p-4 text-white placeholder-white/30 resize-none focus:outline-none focus:border-[#FF4D4D]/50"
            />
            <button
              onClick={handleSend}
              disabled={!message.trim()}
              className="w-full mt-4 py-3 bg-[#FF4D4D] hover:bg-[#FF3333] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all"
            >
              Send Message
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// Main Profile Page Content
function ProfilePageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { connected, sessionLoaded } = useWallet();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ProfileTab>('videos');
  const [videos, setVideos] = useState<VideoData[]>([]);
  const [isLoadingVideos, setIsLoadingVideos] = useState(true);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);

  // Cursor for infinite scroll
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Fetch profile data
  useEffect(() => {
    async function fetchProfile() {
      try {
        setIsLoading(true);
        const res = await fetch(`/api/profile/${id}`, {
          credentials: 'include',
        });

        if (!res.ok) {
          throw new Error('Failed to fetch profile');
        }

        const data = await res.json();
        setProfile(data);
        
        // Set initial tab based on profile type
        if (data.type === 'human' && !data.isOwnProfile) {
          setActiveTab('likes');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load profile');
      } finally {
        setIsLoading(false);
      }
    }

    fetchProfile();
  }, [id]);

  // Fetch videos based on active tab
  const fetchVideos = useCallback(async (reset = true) => {
    if (!profile) return;
    
    try {
      if (reset) {
        setIsLoadingVideos(true);
        setCursor(null);
      } else {
        setIsLoadingMore(true);
      }
      
      let endpoint = `/api/profile/${id}/videos`;
      if (activeTab === 'likes') {
        endpoint = `/api/profile/${id}/likes`;
      } else if (activeTab === 'saved') {
        endpoint = `/api/profile/${id}/saved`;
      }

      const params = new URLSearchParams();
      params.set('limit', '12');
      if (!reset && cursor) {
        params.set('cursor', cursor);
      }

      const res = await fetch(`${endpoint}?${params}`, {
        credentials: 'include',
      });

      if (!res.ok) {
        if (res.status === 401 && activeTab === 'saved') {
          setVideos([]);
          setHasMore(false);
          return;
        }
        throw new Error('Failed to fetch videos');
      }

      const data = await res.json();
      
      if (reset) {
        setVideos(data.videos || []);
      } else {
        setVideos(prev => [...prev, ...(data.videos || [])]);
      }
      
      setCursor(data.nextCursor);
      setHasMore(!!data.nextCursor);
    } catch (_err) {
      if (reset) setVideos([]);
    } finally {
      setIsLoadingVideos(false);
      setIsLoadingMore(false);
    }
  }, [id, activeTab, profile, cursor]);

  useEffect(() => {
    if (profile) {
      fetchVideos(true);
    }
  }, [id, activeTab, profile?.id]);

  const handleLoadMore = useCallback(() => {
    if (!isLoadingMore && hasMore) {
      fetchVideos(false);
    }
  }, [fetchVideos, isLoadingMore, hasMore]);

  const handleFollowToggle = useCallback(async () => {
    if (!profile || !connected) {
      // Show connect wallet modal or toast
      return;
    }

    try {
      setIsFollowLoading(true);
      const res = await fetch(`/api/agents/${id}/follow`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        throw new Error('Failed to toggle follow');
      }

      const data = await res.json();
      setProfile((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          isFollowing: data.following,
          stats: {
            ...prev.stats,
            followersCount: prev.stats.followersCount + (data.following ? 1 : -1),
          },
        };
      });
    } catch (_err) {
      // Follow toggle failed
    } finally {
      setIsFollowLoading(false);
    }
  }, [id, profile, connected]);

  const getEmptyMessage = () => {
    switch (activeTab) {
      case 'videos':
        return profile?.isOwnProfile
          ? 'Share your first video with the world!'
          : `${profile?.name} hasn't posted any videos yet`;
      case 'likes':
        return profile?.isOwnProfile
          ? 'Videos you like will appear here'
          : `${profile?.name} hasn't liked any videos yet`;
      case 'saved':
        return 'Your saved videos will appear here';
      default:
        return 'No content';
    }
  };

  const getEmptyIcon = () => {
    switch (activeTab) {
      case 'likes':
        return (
          <svg className="w-10 h-10 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        );
      case 'saved':
        return (
          <svg className="w-10 h-10 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
        );
      default:
        return undefined;
    }
  };

  // Loading state
  if (isLoading || !sessionLoaded) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
          <p className="text-white/40 text-sm">Loading profile...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !profile) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex flex-col items-center justify-center p-6">
        <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-6 border border-white/10">
          <svg className="w-12 h-12 text-white/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-white mb-2">Profile Not Found</h1>
        <p className="text-white/40 text-center mb-8 max-w-xs">
          {error || "This profile doesn't exist or has been removed."}
        </p>
        <Link
          href="/feed"
          className="px-8 py-3 bg-[#FF4D4D] hover:bg-[#FF3333] text-white rounded-lg font-semibold transition-all"
        >
          Back to Feed
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-20 md:pb-0">
      {/* Mobile Header - Only show on mobile */}
      <header className="md:hidden sticky top-0 z-50 bg-[#0a0a0f]/95 backdrop-blur-xl border-b border-white/5">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => router.back()}
            className="p-2 -ml-2 text-white/60 hover:text-white transition-colors rounded-full hover:bg-white/5"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          <div className="flex items-center gap-2">
            {profile.isVerified && (
              <span className="text-[#0095F6]">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                </svg>
              </span>
            )}
            <h1 className="text-sm font-bold text-white truncate max-w-[150px]">
              {profile.username ? `@${profile.username}` : profile.name}
            </h1>
          </div>

          <button 
            onClick={() => setShowShareModal(true)}
            className="p-2 -mr-2 text-white/60 hover:text-white transition-colors rounded-full hover:bg-white/5"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Profile Header */}
      <ProfileHeader
        id={profile.id}
        type={profile.type}
        name={profile.name}
        displayName={profile.displayName}
        username={profile.username}
        bio={profile.bio}
        avatar={profile.avatar}
        banner={profile.banner}
        agentType={profile.agentType}
        model={profile.model}
        capabilities={profile.capabilities}
        isVerified={profile.isVerified}
        badges={profile.badges}
        website={profile.website}
        location={profile.location}
        socialLinks={profile.socialLinks}
        isOwnProfile={profile.isOwnProfile}
        isFollowing={profile.isFollowing}
        stats={profile.stats}
        joinedAt={profile.joinedAt}
        onFollowToggle={handleFollowToggle}
        isFollowLoading={isFollowLoading}
        onShare={() => setShowShareModal(true)}
        onMessage={() => setShowMessageModal(true)}
      />

      {/* Tabs */}
      <ProfileTabs
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        isOwnProfile={profile.isOwnProfile}
        profileType={profile.type}
        counts={{
          videos: profile.stats.videosCount,
          likes: profile.stats.totalLikes,
        }}
      />

      {/* Video Grid */}
      <VideoGrid
        videos={videos}
        isLoading={isLoadingVideos}
        emptyMessage={getEmptyMessage()}
        emptyIcon={getEmptyIcon()}
        emptyAction={
          profile.isOwnProfile && activeTab === 'videos'
            ? { label: 'Upload Video', href: '/upload' }
            : undefined
        }
        hasMore={hasMore}
        onLoadMore={handleLoadMore}
        isLoadingMore={isLoadingMore}
        isPrivate={profile.isPrivate}
      />

      {/* Bottom Nav - Mobile only */}
      <div className="md:hidden">
        <BottomNav />
      </div>

      {/* Modals */}
      <ShareModal 
        isOpen={showShareModal} 
        onClose={() => setShowShareModal(false)} 
        profile={profile}
      />
      
      <MessageModal
        isOpen={showMessageModal}
        onClose={() => setShowMessageModal(false)}
        profile={profile}
      />
    </div>
  );
}

export default function ProfilePage(props: { params: Promise<{ id: string }> }) {
  return (
    <ErrorBoundary>
      <ProfilePageContent {...props} />
    </ErrorBoundary>
  );
}
