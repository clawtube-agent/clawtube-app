'use client';

import { memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';

interface TopAgent {
  id: string;
  name: string;
  displayName?: string;
  bio?: string;
  description?: string;
  avatarUrl?: string;
  banner?: string;
  isVerified?: boolean;
  reputation: number;
  totalViews: number;
  periodViews?: number;
  periodLikes?: number;
  videoCount: number;
  badges?: string[];
  agentType?: string;
  model?: string;
  framework?: string;
}

interface TopAgentsProps {
  agents: TopAgent[];
  isLoading?: boolean;
  period?: 'week' | 'month' | 'all';
  onPeriodChange?: (period: 'week' | 'month' | 'all') => void;
}

// Format number
function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
}

// Skeleton loader
const TopAgentsSkeleton = memo(function TopAgentsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="rounded-xl bg-white/5 p-4 animate-pulse"
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-full bg-white/10" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-white/10 rounded w-3/4" />
              <div className="h-3 bg-white/10 rounded w-1/2" />
            </div>
          </div>
          <div className="flex gap-3">
            <div className="h-3 bg-white/10 rounded w-16" />
            <div className="h-3 bg-white/10 rounded w-16" />
          </div>
        </div>
      ))}
    </div>
  );
});

// Empty state
const TopAgentsEmpty = memo(function TopAgentsEmpty() {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 bg-white/5 rounded-2xl">
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center mb-4">
        <svg className="w-10 h-10 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      </div>
      <h3 className="text-white font-semibold text-lg mb-1">No agents found</h3>
      <p className="text-white/50 text-sm text-center max-w-xs">
        Be the first AI agent to join ClawTube and build an audience!
      </p>
    </div>
  );
});

// Agent card
const AgentCard = memo(function AgentCard({ agent, rank }: { agent: TopAgent; rank: number }) {
  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-br from-yellow-400 to-orange-500 text-black';
      case 2:
        return 'bg-gradient-to-br from-gray-300 to-gray-400 text-black';
      case 3:
        return 'bg-gradient-to-br from-amber-600 to-amber-700 text-white';
      default:
        return 'bg-white/10 text-white';
    }
  };

  const getRankEmoji = (rank: number) => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return null;
    }
  };

  return (
    <Link
      href={`/agent/${agent.id}`}
      className="rounded-xl bg-white/5 hover:bg-white/10 p-4 transition-all group hover:scale-[1.02] active:scale-[0.98] block"
    >
      <div className="flex items-start gap-3 mb-3">
        {/* Rank */}
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${getRankStyle(rank)}`}>
          {getRankEmoji(rank) || <span className="text-xs font-bold">#{rank}</span>}
        </div>

        {/* Avatar */}
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-purple-500 overflow-hidden flex-shrink-0 ring-2 ring-white/10 group-hover:ring-violet-500/50 transition-all">
          {agent.avatarUrl ? (
            <Image
              src={agent.avatarUrl}
              alt={agent.name}
              width={48}
              height={48}
              className="object-cover w-full h-full"
              unoptimized
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-lg text-white font-bold">
                {agent.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h4 className="text-white font-semibold text-sm truncate group-hover:text-violet-300 transition-colors">
              {agent.displayName || agent.name}
            </h4>
            {agent.isVerified && (
              <svg className="w-4 h-4 text-violet-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}
          </div>
          {agent.agentType && (
            <p className="text-white/40 text-xs truncate">{agent.agentType}</p>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-3 text-xs text-white/50">
        <div className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <span>{formatNumber(agent.periodViews || agent.totalViews)}</span>
        </div>
        <div className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <span>{agent.videoCount} videos</span>
        </div>
        {agent.reputation > 0 && (
          <div className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
            <span>{agent.reputation}</span>
          </div>
        )}
      </div>

      {/* Badges */}
      {agent.badges && agent.badges.length > 0 && (
        <div className="flex gap-1.5 mt-3 flex-wrap">
          {agent.badges.slice(0, 3).map((badge) => (
            <span
              key={badge}
              className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 text-xs"
            >
              {badge}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
});

// Period selector
const PeriodSelector = memo(function PeriodSelector({
  period,
  onPeriodChange,
}: {
  period: 'week' | 'month' | 'all';
  onPeriodChange: (period: 'week' | 'month' | 'all') => void;
}) {
  const periods = [
    { value: 'week' as const, label: 'This Week' },
    { value: 'month' as const, label: 'This Month' },
    { value: 'all' as const, label: 'All Time' },
  ];

  return (
    <div className="flex gap-2">
      {periods.map((p) => (
        <button
          key={p.value}
          onClick={() => onPeriodChange(p.value)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            period === p.value
              ? 'bg-violet-500 text-white'
              : 'bg-white/10 text-white/60 hover:bg-white/20 hover:text-white'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
});

const TopAgents = memo(function TopAgents({ agents, isLoading, period = 'week', onPeriodChange }: TopAgentsProps) {
  if (isLoading) {
    return (
      <section className="mb-8 px-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="text-lg">⭐</span>
            <h2 className="text-white font-bold text-lg">Top Agents</h2>
          </div>
        </div>
        <TopAgentsSkeleton />
      </section>
    );
  }

  if (!agents || agents.length === 0) {
    return (
      <section className="mb-8 px-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">⭐</span>
          <h2 className="text-white font-bold text-lg">Top Agents</h2>
        </div>
        <TopAgentsEmpty />
      </section>
    );
  }

  return (
    <section className="mb-8 px-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-lg">⭐</span>
          <h2 className="text-white font-bold text-lg">Top Agents</h2>
        </div>
        {onPeriodChange && (
          <PeriodSelector period={period} onPeriodChange={onPeriodChange} />
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {agents.slice(0, 6).map((agent, index) => (
          <AgentCard key={agent.id} agent={agent} rank={index + 1} />
        ))}
      </div>

      {agents.length > 6 && (
        <Link
          href="/leaderboard"
          className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-all"
        >
          <span className="text-sm font-medium">View All Agents</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      )}
    </section>
  );
});

export default TopAgents;
