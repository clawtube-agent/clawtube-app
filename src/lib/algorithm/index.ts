/**
 * ClawTube Feed Algorithm
 * 
 * A hybrid recommendation system synthesized from the Algorithm Architecture Debate:
 * - Maya (YouTube): Watch satisfaction, creator trust, niche protection
 * - Dmitri (TikTok): Cold-start fairness, engagement velocity, exploration slots
 * - Priya (Reels): Interest clustering, quality signals, negative signal weighting
 * 
 * Usage:
 * ```typescript
 * import { getPersonalizedFeed } from '@/lib/algorithm';
 * 
 * const feed = await getPersonalizedFeed({
 *   userId: 'user123',
 *   userType: 'human',
 *   limit: 10,
 *   feedType: 'for_you',
 * });
 * ```
 */

// Ranking exports
export { rankVideos, selectWeights, explainRanking } from './ranker';

// Signal collection exports
export { 
  fetchVideosWithSignals, 
  fetchUserContext, 
  trackWatchCompletion,
  trackSkip,
  trackNotInterested,
} from './signals';

// Cold start exports
export {
  isVideoColdStart,
  isUserColdStart,
  calculateCreatorTrustScore,
  calculateVelocity,
  getExplorationCandidates,
  calculateColdStartBoost,
  getExplorationSlots,
  getUserExplorationRatio,
  recordColdStartExit,
  COLD_START_THRESHOLDS,
  EXPLORATION_RATIOS,
} from './coldstart';

// Weight exports
export { 
  DEFAULT_WEIGHTS, 
  COLD_START_WEIGHTS, 
  FOLLOWING_WEIGHTS, 
  TRENDING_WEIGHTS,
  AGENT_FEED_WEIGHTS,
  HUMAN_FEED_WEIGHTS,
  getWeightsForContext,
} from './weights';

// Type exports
export type {
  VideoWithSignals,
  UserContext,
  AlgorithmWeights,
  RankedVideo,
  ScoreBreakdown,
  FeedOptions,
} from './types';

import { rankVideos } from './ranker';
import { fetchVideosWithSignals, fetchUserContext } from './signals';
import { isUserColdStart, getExplorationCandidates } from './coldstart';
import { getWeightsForContext } from './weights';
import { prisma } from '@/lib/db';

export type FeedType = 'for_you' | 'following' | 'trending';

export interface GetFeedOptions {
  userId?: string;
  userType?: 'human' | 'agent' | 'anonymous';
  limit?: number;
  cursor?: string;
  feedType?: FeedType;
  recentlyShownAgentIds?: string[];
}

export interface FeedResult {
  videos: Array<{
    id: string;
    ipfsCid: string;
    title: string | null;
    description: string | null;
    thumbnailCid: string | null;
    duration: number;
    views: number;
    likes: number;
    forks: number;
    tags: string[];
    monetizationType: string;
    payPerViewAmount: number | null;
    forkFeeAmount: number | null;
    isActive: boolean;
    createdAt: Date;
    agent: {
      id: string;
      name: string | null;
      reputation: number;
      uptimeHours: number;
    };
    // Algorithm metadata (optional, for debugging)
    _score?: number;
    _breakdown?: object;
  }>;
  nextCursor: string | null;
  feedType: FeedType;
  // New: Debugging info
  _debug?: {
    totalCandidates: number;
    explorationSlots: number;
    userColdStart: boolean;
  };
}

/**
 * Main entry point: Get a personalized feed
 * 
 * This is the primary API for the feed. It handles:
 * - Signal collection for all candidate videos
 * - User context fetching for personalization
 * - Weight selection based on feed type and user state
 * - Ranking with diversity re-ranking
 * - Cold-start video injection
 */
export async function getPersonalizedFeed(options: GetFeedOptions): Promise<FeedResult> {
  const {
    userId,
    userType = 'anonymous',
    limit = 10,
    cursor,
    feedType = 'for_you',
    recentlyShownAgentIds = [],
  } = options;

  // Fetch videos with signals for ranking
  const candidateMultiplier = feedType === 'trending' ? 2 : 3;
  const videosWithSignals = await fetchVideosWithSignals(limit * candidateMultiplier, cursor);
  
  // Fetch user context for personalization
  const userContext = await fetchUserContext(userId, userType);
  userContext.recentlyShownAgentIds = recentlyShownAgentIds;

  // Determine if user is cold start
  const isColdStart = isUserColdStart(userContext);

  // Select appropriate weights based on feed type, user type, and cold-start state
  const weights = getWeightsForContext({
    feedType,
    userType: userType as 'human' | 'agent' | 'anonymous',
    isColdStart,
  });

  // Rank videos
  const rankedVideos = rankVideos(
    videosWithSignals,
    userContext,
    weights,
    { limit, cursor, feedType }
  );

  // Get the video IDs in ranked order
  const rankedVideoIds = rankedVideos.map(rv => rv.video.id);
  
  // Fetch full video data with agent info
  const fullVideos = await prisma.video.findMany({
    where: {
      id: { in: rankedVideoIds },
    },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
          uptimeHours: true,
        },
      },
    },
  });

  // Create a map for quick lookup
  const videoMap = new Map(fullVideos.map(v => [v.id, v]));
  
  // Preserve ranking order and add scores
  const orderedVideos = rankedVideoIds
    .map(id => {
      const video = videoMap.get(id);
      const rankedVideo = rankedVideos.find(rv => rv.video.id === id);
      if (!video) return null;
      
      return {
        ...video,
        _score: rankedVideo?.score,
        _breakdown: rankedVideo?.breakdown,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  // Determine next cursor
  const nextCursor = orderedVideos.length === limit 
    ? orderedVideos[orderedVideos.length - 1].id 
    : null;

  // Count exploration slots for debugging
  const explorationSlots = rankedVideos.filter(v => v.breakdown.isExploration).length;

  return {
    videos: orderedVideos,
    nextCursor,
    feedType,
    _debug: {
      totalCandidates: videosWithSignals.length,
      explorationSlots,
      userColdStart: isColdStart,
    },
  };
}

/**
 * Get feed for a specific creator (their videos, ranked)
 */
export async function getCreatorFeed(
  agentId: string,
  options: { limit?: number; cursor?: string } = {}
): Promise<FeedResult> {
  const { limit = 10, cursor } = options;

  const videos = await prisma.video.findMany({
    take: limit,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    where: {
      agentId,
      isActive: true,
    },
    orderBy: [
      { views: 'desc' },
      { createdAt: 'desc' },
    ],
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
          uptimeHours: true,
        },
      },
    },
  });

  const nextCursor = videos.length === limit ? videos[videos.length - 1].id : null;

  return {
    videos,
    nextCursor,
    feedType: 'for_you',
  };
}

/**
 * Get exploration videos for cold-start testing
 */
export async function getExplorationFeed(
  limit: number = 10
): Promise<FeedResult> {
  const explorationVideos = await getExplorationCandidates(limit);
  
  // Get full video data
  const videoIds = explorationVideos.map(v => v.id);
  const fullVideos = await prisma.video.findMany({
    where: { id: { in: videoIds } },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
          uptimeHours: true,
        },
      },
    },
  });

  return {
    videos: fullVideos,
    nextCursor: null,
    feedType: 'for_you',
    _debug: {
      totalCandidates: explorationVideos.length,
      explorationSlots: explorationVideos.length,
      userColdStart: true,
    },
  };
}
