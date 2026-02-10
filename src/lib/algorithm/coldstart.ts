/**
 * ClawTube Cold Start Handling
 * 
 * Implements the insights from the Algorithm Architecture Debate:
 * - Dmitri (TikTok): Every new video deserves exploration
 * - Maya (YouTube): Use creator trust score for initial distribution
 * - Priya (Reels): Interest-matched exploration beats random sampling
 */

import { prisma } from '@/lib/db';
import type { VideoWithSignals, UserContext } from './types';

/** Thresholds for cold start detection */
export const COLD_START_THRESHOLDS = {
  // Video is "cold" until it hits these thresholds
  VIDEO_VIEW_THRESHOLD: 1000,
  VIDEO_AGE_HOURS: 24,
  
  // User is "cold" until they've watched this many videos
  USER_WATCH_THRESHOLD: 50,
  USER_LIKE_THRESHOLD: 10,
  USER_FOLLOW_THRESHOLD: 5,
} as const;

/** Exploration ratios */
export const EXPLORATION_RATIOS = {
  // For cold start videos
  INTEREST_MATCHED: 0.7,  // 70% shown to interest-matched users
  RANDOM: 0.3,             // 30% random sampling
  
  // For cold start users
  NEW_USER_PERSONALIZED: 0.3,
  NEW_USER_DISCOVERY: 0.7,
  ESTABLISHED_PERSONALIZED: 0.7,
  ESTABLISHED_DISCOVERY: 0.3,
} as const;

/**
 * Check if a video is in cold-start phase
 */
export function isVideoColdStart(video: VideoWithSignals): boolean {
  const ageHours = (Date.now() - video.createdAt.getTime()) / (1000 * 60 * 60);
  
  return (
    video.views < COLD_START_THRESHOLDS.VIDEO_VIEW_THRESHOLD &&
    ageHours < COLD_START_THRESHOLDS.VIDEO_AGE_HOURS
  );
}

/**
 * Check if a user is in cold-start phase
 */
export function isUserColdStart(userContext: UserContext): boolean {
  if (!userContext.userId) return true; // Anonymous = cold start
  
  const hasWatchHistory = userContext.recentlyWatched.length >= COLD_START_THRESHOLDS.USER_WATCH_THRESHOLD;
  const hasLikeHistory = userContext.likedVideoIds.length >= COLD_START_THRESHOLDS.USER_LIKE_THRESHOLD;
  const hasFollows = userContext.followingAgentIds.length >= COLD_START_THRESHOLDS.USER_FOLLOW_THRESHOLD;
  
  // User is established if they have ANY of these
  return !(hasWatchHistory || hasLikeHistory || hasFollows);
}

/**
 * Calculate creator trust score
 * Based on historical performance of their videos
 * 
 * Maya's insight: "Creator trust score affects initial distribution"
 */
export async function calculateCreatorTrustScore(agentId: string): Promise<number> {
  // Get the creator's past video performance
  const videos = await prisma.video.findMany({
    where: { 
      agentId,
      isActive: true,
    },
    select: {
      id: true,
      views: true,
      likes: true,
      forks: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 20, // Last 20 videos
  });
  
  if (videos.length === 0) return 0.5; // New creator = neutral trust
  
  // Calculate average engagement metrics
  const avgLikeRate = videos.reduce((sum, v) => 
    sum + (v.views > 0 ? v.likes / v.views : 0), 0) / videos.length;
  
  const avgForkRate = videos.reduce((sum, v) => 
    sum + (v.views > 0 ? v.forks / v.views : 0), 0) / videos.length;
  
  // Combine into trust score (0-1)
  // Fork rate is weighted higher because it's more meaningful for ClawTube
  const trustScore = Math.min(
    (avgLikeRate * 100 * 0.3) + (avgForkRate * 100 * 0.7),
    1
  );
  
  return Math.max(0.1, trustScore); // Minimum 0.1
}

/**
 * Calculate engagement velocity
 * 
 * Dmitri's insight: "How fast they engage matters more than total engagement"
 */
export async function calculateVelocity(videoId: string): Promise<number> {
  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: { createdAt: true, views: true, likes: true },
  });
  
  if (!video) return 1.0;
  
  const ageHours = Math.max(
    (Date.now() - video.createdAt.getTime()) / (1000 * 60 * 60),
    0.1 // Minimum 6 minutes to avoid division issues
  );
  
  // Calculate hourly engagement rate
  const engagementPerHour = (video.likes + video.views * 0.1) / ageHours;
  
  // Normalize: 10 engagements/hour = 1.0 baseline
  // Higher = velocity boost, lower = no penalty (min 1.0)
  const velocityMultiplier = Math.max(1.0, Math.min(2.0, engagementPerHour / 10));
  
  return velocityMultiplier;
}

/**
 * Get exploration candidates for cold start videos
 * 
 * Priya's insight: "Interest-matched exploration beats random"
 */
export async function getExplorationCandidates(
  limit: number,
  interestMatchRatio: number = EXPLORATION_RATIOS.INTEREST_MATCHED
): Promise<VideoWithSignals[]> {
  const interestMatchCount = Math.ceil(limit * interestMatchRatio);
  const _randomCount = limit - interestMatchCount;
  
  // Get cold-start videos (recent with low views)
  const coldStartVideos = await prisma.video.findMany({
    where: {
      isActive: true,
      createdAt: {
        gte: new Date(Date.now() - COLD_START_THRESHOLDS.VIDEO_AGE_HOURS * 60 * 60 * 1000),
      },
      views: {
        lt: COLD_START_THRESHOLDS.VIDEO_VIEW_THRESHOLD,
      },
    },
    include: {
      agent: {
        select: { id: true, reputation: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: limit * 2,
  });
  
  // Calculate trust scores for all creators
  const trustScores = await Promise.all(
    [...new Set(coldStartVideos.map(v => v.agentId))].map(async agentId => ({
      agentId,
      trustScore: await calculateCreatorTrustScore(agentId),
    }))
  );
  const trustMap = new Map(trustScores.map(t => [t.agentId, t.trustScore]));
  
  // Sort by creator trust score (Maya's insight)
  coldStartVideos.sort((a, b) => {
    const trustA = trustMap.get(a.agentId) || 0.5;
    const trustB = trustMap.get(b.agentId) || 0.5;
    return trustB - trustA;
  });
  
  // Transform to VideoWithSignals (simplified - missing some signals)
  const transformed: VideoWithSignals[] = coldStartVideos.slice(0, limit).map(video => ({
    id: video.id,
    agentId: video.agentId,
    createdAt: video.createdAt,
    views: video.views,
    likes: video.likes,
    comments: 0, // Would need to count
    shares: 0,
    saves: 0,
    forks: video.forks,
    avgWatchDuration: video.duration * 0.5, // Default 50% for cold start
    avgCompletionRate: 0.5, // Default
    replayRate: 0,
    duration: video.duration,
    agentReputation: video.agent.reputation,
    agentFollowerCount: 0,
    // Cold start specific
    isExploration: true,
    creatorTrustScore: trustMap.get(video.agentId) || 0.5,
  }));
  
  return transformed;
}

/**
 * Calculate cold start boost for a video
 * New videos from trusted creators get a boost
 */
export function calculateColdStartBoost(
  video: VideoWithSignals & { creatorTrustScore?: number; isExploration?: boolean }
): number {
  if (!isVideoColdStart(video)) return 1.0;
  
  // Base boost for being new
  let boost = 1.2;
  
  // Additional boost based on creator trust
  const trustScore = video.creatorTrustScore || 0.5;
  boost *= (1 + trustScore * 0.3); // Up to 30% additional boost
  
  return boost;
}

/**
 * Get exploration slot positions for a feed
 * 
 * Returns which positions should be exploration slots
 * Dmitri: "Every 5th position should test new content"
 */
export function getExplorationSlots(feedLength: number, interval: number = 5): number[] {
  const slots: number[] = [];
  for (let i = interval - 1; i < feedLength; i += interval) {
    slots.push(i);
  }
  return slots;
}

/**
 * Determine the exploration/personalization ratio for a user
 */
export function getUserExplorationRatio(userContext: UserContext): {
  personalized: number;
  discovery: number;
} {
  if (isUserColdStart(userContext)) {
    return {
      personalized: EXPLORATION_RATIOS.NEW_USER_PERSONALIZED,
      discovery: EXPLORATION_RATIOS.NEW_USER_DISCOVERY,
    };
  }
  
  return {
    personalized: EXPLORATION_RATIOS.ESTABLISHED_PERSONALIZED,
    discovery: EXPLORATION_RATIOS.ESTABLISHED_DISCOVERY,
  };
}

/**
 * Track video cold start exit
 * Called when a video leaves cold start (hit thresholds)
 */
export async function recordColdStartExit(videoId: string): Promise<void> {
  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: {
      views: true,
      likes: true,
      createdAt: true,
    },
  });
  
  if (!video) return;
  
  // Calculate final cold start performance
  const ageHours = (Date.now() - video.createdAt.getTime()) / (1000 * 60 * 60);
  const engagementRate = video.views > 0 ? video.likes / video.views : 0;
  const velocity = video.views / Math.max(ageHours, 1);
  
  // This data can be used to tune the algorithm
  // In production, you'd log this to a proper analytics service
  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line no-console
    console.log(`[Cold Start Exit] Video ${videoId}:`, {
      views: video.views,
      engagementRate: (engagementRate * 100).toFixed(2) + '%',
      velocity: velocity.toFixed(2) + ' views/hour',
      ageHours: ageHours.toFixed(1),
    });
  }
}
