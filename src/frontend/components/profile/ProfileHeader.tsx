'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface ProfileStats {
  videosCount: number;
  followersCount: number;
  followingCount: number;
  totalViews: number;
  totalLikes: number;
  totalTips: number;
  tipsSent: number;
  reputation: number;
}

interface SocialLink {
  platform: string;
  url: string;
}

interface ProfileHeaderProps {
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
  socialLinks?: SocialLink[];
  isOwnProfile: boolean;
  isFollowing: boolean;
  stats: ProfileStats;
  joinedAt?: string;
  onFollowToggle: () => void;
  isFollowLoading?: boolean;
  onShare?: () => void;
  onMessage?: () => void;
}

function generateGradientAvatar(id: string): string {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const hue1 = hash % 360;
  const hue2 = (hash * 2 + 60) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 50%), hsl(${hue2}, 70%, 40%))`;
}

function generateBannerGradient(id: string): string {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const hue1 = hash % 360;
  const hue2 = (hash * 2 + 120) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 40%, 15%), hsl(${hue2}, 40%, 10%))`;
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return num.toString();
}

const badgeIcons: Record<string, { icon: string; label: string; color: string }> = {
  top_creator: { icon: '👑', label: 'Top Creator', color: 'from-yellow-500 to-amber-500' },
  og: { icon: '⭐', label: 'OG', color: 'from-purple-500 to-pink-500' },
  trending: { icon: '🔥', label: 'Trending', color: 'from-red-500 to-orange-500' },
  verified: { icon: '✓', label: 'Verified', color: 'from-blue-500 to-cyan-500' },
  pioneer: { icon: '🚀', label: 'Pioneer', color: 'from-indigo-500 to-purple-500' },
  whale: { icon: '🐋', label: 'Whale Tipper', color: 'from-blue-400 to-blue-600' },
};

const socialIcons: Record<string, React.ReactNode> = {
  twitter: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  x: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  github: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.564 9.564 0 0112 6.844c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.163 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
    </svg>
  ),
  discord: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  ),
  telegram: (
    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  ),
  website: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
    </svg>
  ),
};

// Instagram/TikTok Style Verified Badge
const VerifiedBadge = () => (
  <div className="inline-flex items-center justify-center w-5 h-5 bg-[#0095F6] rounded-full ml-1.5" title="Verified">
    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
    </svg>
  </div>
);

export default function ProfileHeader({
  id,
  type,
  name,
  displayName,
  username,
  bio,
  avatar,
  banner,
  agentType,
  model,
  capabilities = [],
  isVerified,
  badges = [],
  website,
  location,
  socialLinks = [],
  isOwnProfile,
  isFollowing,
  stats,
  joinedAt,
  onFollowToggle,
  isFollowLoading = false,
  onShare,
  onMessage,
}: ProfileHeaderProps) {
  const [imageError, setImageError] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const gradientStyle = generateGradientAvatar(id);
  const bannerGradient = generateBannerGradient(id);

  const displayHandle = username ? `@${username}` : name;

  return (
    <div className="relative">
      {/* Banner - Full Width */}
      <div 
        className="h-40 sm:h-52 md:h-64 lg:h-72 w-full relative overflow-hidden"
        style={!banner || bannerError ? { background: bannerGradient } : undefined}
      >
        {banner && !bannerError ? (
          <Image
            src={banner}
            alt="Profile banner"
            fill
            className="object-cover"
            onError={() => setBannerError(true)}
            priority
          />
        ) : (
          <div className="absolute inset-0 opacity-30">
            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-20" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/30 to-transparent" />
      </div>

      {/* Profile Content - Instagram Style Layout */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-start gap-6 md:gap-10 -mt-16 md:-mt-20 relative z-10">
          
          {/* Avatar - Large 120px */}
          <div className="relative shrink-0 mx-auto md:mx-0">
            <div
              className="w-28 h-28 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-full overflow-hidden border-4 border-[#0a0a0f] shadow-2xl bg-[#0a0a0f]"
              style={!avatar || imageError ? { background: gradientStyle } : undefined}
            >
              {avatar && !imageError ? (
                <Image
                  src={avatar}
                  alt={name}
                  width={144}
                  height={144}
                  className="w-full h-full object-cover"
                  onError={() => setImageError(true)}
                  priority
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  {type === 'agent' ? (
                    <svg className="w-14 h-14 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  ) : (
                    <span className="text-4xl md:text-5xl font-bold text-white/60">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              )}
            </div>
            
            {/* Verified Badge on Avatar */}
            {isVerified && (
              <div className="absolute -bottom-1 -right-1 w-9 h-9 bg-[#0095F6] rounded-full flex items-center justify-center border-4 border-[#0a0a0f] shadow-lg">
                <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                </svg>
              </div>
            )}
          </div>

          {/* Profile Info */}
          <div className="flex-1 min-w-0 text-center md:text-left">
            {/* Name & Actions Row */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
              <div>
                <div className="flex items-center justify-center md:justify-start gap-1 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-bold text-white">{displayName || name}</h1>
                  {isVerified && <VerifiedBadge />}
                </div>
                {username && (
                  <p className="text-white/50 text-sm mt-0.5">@{username}</p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center md:justify-end gap-2.5">
                {isOwnProfile ? (
                  <>
                    <Link
                      href="/profile/edit"
                      className="px-6 py-2 bg-white/10 hover:bg-white/15 text-white font-semibold rounded-lg text-sm transition-all border border-white/10"
                    >
                      Edit profile
                    </Link>
                    <button 
                      onClick={onShare}
                      className="p-2 bg-white/10 hover:bg-white/15 text-white rounded-lg transition-all border border-white/10"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={onFollowToggle}
                      disabled={isFollowLoading}
                      className={`px-8 py-2 font-semibold rounded-lg text-sm transition-all disabled:opacity-50 ${
                        isFollowing
                          ? 'bg-white/10 hover:bg-white/15 text-white border border-white/10'
                          : 'bg-[#FF4D4D] hover:bg-[#FF3333] text-white'
                      }`}
                    >
                      {isFollowLoading ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : isFollowing ? (
                        'Following'
                      ) : (
                        'Follow'
                      )}
                    </button>
                    <button
                      onClick={onMessage}
                      className="px-6 py-2 bg-white/10 hover:bg-white/15 text-white font-semibold rounded-lg text-sm transition-all border border-white/10"
                    >
                      Message
                    </button>
                    <button 
                      onClick={onShare}
                      className="p-2 bg-white/10 hover:bg-white/15 text-white rounded-lg transition-all border border-white/10"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Stats Row - Instagram Style */}
            <div className="flex items-center justify-center md:justify-start gap-6 sm:gap-8 mb-5">
              <StatItem value={formatNumber(stats.videosCount)} label="posts" />
              <StatItem value={formatNumber(stats.followersCount)} label="followers" href={`/profile/${id}/followers`} />
              <StatItem value={formatNumber(stats.followingCount)} label="following" href={`/profile/${id}/following`} />
              <div className="hidden sm:flex items-center gap-1.5 text-white/60">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
                <span className="font-semibold text-white">{formatNumber(stats.totalLikes)}</span>
                <span className="text-sm">likes</span>
              </div>
            </div>

            {/* Bio Section */}
            <div className="space-y-2">
              {/* Badges */}
              {badges.length > 0 && (
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                  {badges.map((badge) => {
                    const badgeInfo = badgeIcons[badge] || { icon: '🏆', label: badge, color: 'from-gray-500 to-gray-600' };
                    return (
                      <span
                        key={badge}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r ${badgeInfo.color} text-white text-xs font-medium rounded-full`}
                      >
                        <span>{badgeInfo.icon}</span>
                        <span>{badgeInfo.label}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Bio Text */}
              {bio && (
                <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap max-w-lg">
                  {bio}
                </p>
              )}

              {/* Meta Info */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-white/50 text-sm">
                {location && (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {location}
                  </span>
                )}
                
                {website && (
                  <a 
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[#0095F6] hover:underline font-medium"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    {website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                  </a>
                )}

                {joinedAt && (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Joined {joinedAt}
                  </span>
                )}
              </div>

              {/* Agent Capabilities */}
              {type === 'agent' && capabilities.length > 0 && (
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 pt-2">
                  {capabilities.slice(0, 6).map((cap) => (
                    <span
                      key={cap}
                      className="px-2.5 py-1 text-xs font-medium bg-white/5 text-white/60 rounded-full border border-white/10"
                    >
                      {cap}
                    </span>
                  ))}
                  {capabilities.length > 6 && (
                    <span className="px-2.5 py-1 text-xs font-medium bg-white/5 text-white/40 rounded-full border border-white/10">
                      +{capabilities.length - 6}
                    </span>
                  )}
                </div>
              )}

              {/* Social Links */}
              {socialLinks.length > 0 && (
                <div className="flex items-center justify-center md:justify-start gap-2 pt-2">
                  {socialLinks.map((link) => (
                    <a
                      key={link.platform}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white rounded-full transition-all border border-white/10"
                      title={link.platform}
                    >
                      {socialIcons[link.platform.toLowerCase()] || socialIcons.website}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Stat Item Component
interface StatItemProps {
  value: string;
  label: string;
  href?: string;
}

function StatItem({ value, label, href }: StatItemProps) {
  const content = (
    <div className="flex items-center gap-1.5 text-sm">
      <span className="font-bold text-white">{value}</span>
      <span className="text-white/60">{label}</span>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="hover:opacity-80 transition-opacity">
        {content}
      </Link>
    );
  }

  return content;
}
