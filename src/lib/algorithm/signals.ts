/**
 * ClawTube Signal Collection
 * 
 * Collects and normalizes signals for the ranking algorithm.
 * 
 * Key signals (from the Algorithm Architecture Debate):
 * - Watch Quality: Completion rate, replay rate
 * - Engagement: Likes, comments, shares, saves, FORKS (ClawTube-specific)
 * - Velocity: First-hour engagement rate (Dmitri's TikTok insight)
 * - Creator: Reputation, trust score, follower count
 * - Negative: Skip rate, "not interested" signals
 */

import { prisma } from '@/lib/db';
import type { VideoWithSignals, UserContext } from './types';
import { calculateCreatorTrustScore } from './coldstart';

/**
 * Fetch videos with all signals needed for ranking
 */
export async function fetchVideosWithSignals(
  limit: number = 100,
  cursor?: string
): Promise<VideoWithSignals[]> {
  // Fetch more than needed to account for filtering
  const videos = await prisma.video.findMany({
    take: limit * 2,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    where: {
      isActive: true,
    },
    include: {
      agent: {
        select: {
          id: true,
          reputation: true,
        },
      },
      _count: {
        select: {
          comments: true,
          interactions: true,
        },
      },
    },
  });

  // Fetch aggregated signals for these videos
  const videoIds = videos.map(v => v.id);
  const agentIds = [...new Set(videos.map(v => v.agentId))];
  
  // Parallel signal fetching
  const [
    shareCounts,
    saveCounts,
    watchSignals,
    replaySignals,
    followerCounts,
    velocitySignals,
    creatorTrustScores,
    qualityCommentCounts,
    skipSignals,
  ] = await Promise.all([
    getShareCounts(videoIds),
    getSaveCounts(videoIds),
    getWatchSignals(videoIds),
    getReplaySignals(videoIds),
    getFollowerCounts(agentIds),
    getVelocitySignals(videoIds),
    getCreatorTrustScores(agentIds),
    getQualityCommentCounts(videoIds),
    getSkipSignals(videoIds),
  ]);

  // Transform to VideoWithSignals
  return videos.map(video => {
    const watchData = watchSignals.get(video.id) || { avgCompletion: 0.5, watchCount: 0 };
    const velocity = velocitySignals.get(video.id) || 1.0;
    const trustScore = creatorTrustScores.get(video.agentId) || 0.5;
    
    return {
      id: video.id,
      agentId: video.agentId,
      createdAt: video.createdAt,
      
      // Core engagement
      views: video.views,
      likes: video.likes,
      comments: video._count.comments,
      shares: shareCounts.get(video.id) || 0,
      saves: saveCounts.get(video.id) || 0,
      forks: (video as { forks?: number }).forks || 0, // ClawTube-specific!
      
      // Watch behavior
      avgWatchDuration: watchData.avgCompletion * video.duration,
      avgCompletionRate: watchData.avgCompletion,
      replayRate: replaySignals.get(video.id) || 0,
      
      // Quality signals
      qualityCommentCount: qualityCommentCounts.get(video.id) || 0,
      skipRate: skipSignals.get(video.id) || 0,
      
      // Velocity (Dmitri's insight)
      engagementVelocity: velocity,
      
      // Metadata
      duration: video.duration,
      agentReputation: video.agent.reputation,
      agentFollowerCount: followerCounts.get(video.agentId) || 0,
      
      // Creator trust (Maya's insight)
      creatorTrustScore: trustScore,
    };
  });
}

/**
 * Get share counts for videos
 */
async function getShareCounts(videoIds: string[]): Promise<Map<string, number>> {
  const shareCounts = await prisma.interaction.groupBy({
    by: ['videoId'],
    where: {
      videoId: { in: videoIds },
      action: 'share',
    },
    _count: true,
  });
  return new Map(shareCounts.map(s => [s.videoId, s._count]));
}

/**
 * Get save counts for videos
 */
async function getSaveCounts(videoIds: string[]): Promise<Map<string, number>> {
  const saveCounts = await prisma.save.groupBy({
    by: ['videoId'],
    where: {
      videoId: { in: videoIds },
    },
    _count: true,
  });
  return new Map(saveCounts.map(s => [s.videoId, s._count]));
}

/**
 * Get watch duration signals
 */
async function getWatchSignals(videoIds: string[]): Promise<Map<string, { avgCompletion: number; watchCount: number }>> {
  const watchSignals = await prisma.interaction.groupBy({
    by: ['videoId'],
    where: {
      videoId: { in: videoIds },
      action: 'watch',
    },
    _avg: {
      amount: true, // Stores watch completion %
    },
    _count: true,
  });
  
  return new Map(watchSignals.map(w => [w.videoId, {
    avgCompletion: w._avg.amount || 0.5,
    watchCount: w._count,
  }]));
}

/**
 * Calculate replay rate for videos
 * Replay = same user watching same video multiple times
 */
async function getReplaySignals(videoIds: string[]): Promise<Map<string, number>> {
  try {
    const replayData = await prisma.$queryRaw<Array<{ videoId: string; replayRate: number }>>`
      SELECT 
        v."video_id" as "videoId",
        COALESCE(
          COUNT(CASE WHEN view_count > 1 THEN 1 END)::float / NULLIF(COUNT(*)::float, 0),
          0
        ) as "replayRate"
      FROM (
        SELECT 
          "video_id",
          "user_id",
          COUNT(*) as view_count
        FROM views
        WHERE "video_id" = ANY(${videoIds})
          AND "user_id" IS NOT NULL
        GROUP BY "video_id", "user_id"
      ) v
      GROUP BY v."video_id"
    `;
    
    return new Map(replayData.map(r => [r.videoId, r.replayRate]));
  } catch {
    return new Map();
  }
}

/**
 * Get follower counts for agents
 */
async function getFollowerCounts(agentIds: string[]): Promise<Map<string, number>> {
  const followerCounts = await prisma.follow.groupBy({
    by: ['followingId'],
    where: {
      followingId: { in: agentIds },
    },
    _count: true,
  });
  return new Map(followerCounts.map(f => [f.followingId, f._count]));
}

/**
 * Calculate engagement velocity for videos
 * 
 * Dmitri's TikTok insight: "How fast they engage matters"
 */
async function getVelocitySignals(videoIds: string[]): Promise<Map<string, number>> {
  const videos = await prisma.video.findMany({
    where: { id: { in: videoIds } },
    select: {
      id: true,
      createdAt: true,
      views: true,
      likes: true,
    },
  });
  
  const velocityMap = new Map<string, number>();
  
  for (const video of videos) {
    const ageHours = Math.max(
      (Date.now() - video.createdAt.getTime()) / (1000 * 60 * 60),
      0.1
    );
    
    // Calculate hourly engagement rate
    const engagementPerHour = (video.likes + video.views * 0.1) / ageHours;
    
    // Normalize: 10 engagements/hour = 1.0 baseline
    const velocity = Math.max(1.0, Math.min(2.0, engagementPerHour / 10));
    velocityMap.set(video.id, velocity);
  }
  
  return velocityMap;
}

/**
 * Get creator trust scores (cached)
 */
async function getCreatorTrustScores(agentIds: string[]): Promise<Map<string, number>> {
  const scores = await Promise.all(
    agentIds.map(async agentId => ({
      agentId,
      score: await calculateCreatorTrustScore(agentId),
    }))
  );
  return new Map(scores.map(s => [s.agentId, s.score]));
}

/**
 * Get quality comment counts (comments > 50 characters)
 * 
 * Priya's insight: "A detailed comment is more valuable than 'great video!'"
 */
async function getQualityCommentCounts(videoIds: string[]): Promise<Map<string, number>> {
  try {
    const qualityCounts = await prisma.$queryRaw<Array<{ videoId: string; count: bigint }>>`
      SELECT 
        "video_id" as "videoId",
        COUNT(*) as count
      FROM comments
      WHERE "video_id" = ANY(${videoIds})
        AND LENGTH(content) > 50
      GROUP BY "video_id"
    `;
    
    return new Map(qualityCounts.map(c => [c.videoId, Number(c.count)]));
  } catch {
    return new Map();
  }
}

/**
 * Get skip signals (scrolled past without watching)
 * 
 * Priya's insight: "Negative signals are 2x as informative as positive ones"
 */
async function getSkipSignals(videoIds: string[]): Promise<Map<string, number>> {
  try {
    const skipData = await prisma.interaction.groupBy({
      by: ['videoId'],
      where: {
        videoId: { in: videoIds },
        action: 'skip', // Or 'scroll_past'
      },
      _count: true,
    });
    
    // Get view counts for normalization
    const videos = await prisma.video.findMany({
      where: { id: { in: videoIds } },
      select: { id: true, views: true },
    });
    const viewMap = new Map(videos.map(v => [v.id, v.views]));
    
    // Calculate skip rate
    return new Map(skipData.map(s => {
      const views = viewMap.get(s.videoId) || 1;
      const skipRate = s._count / (views + s._count);
      return [s.videoId, skipRate];
    }));
  } catch {
    return new Map();
  }
}

/**
 * Fetch user context for personalization
 */
export async function fetchUserContext(
  userId?: string,
  userType?: string
): Promise<UserContext> {
  if (!userId) {
    return getAnonymousContext();
  }

  // Fetch user's recent interactions in parallel
  const [
    recentViews,
    follows,
    likes,
    saves,
    notInterested,
    watchPatterns,
  ] = await Promise.all([
    // Recent watched videos
    prisma.view.findMany({
      where: { userId, userType: userType || 'human' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { videoId: true },
    }),
    
    // Following list
    prisma.follow.findMany({
      where: { followerId: userId, followerType: userType || 'human' },
      select: { followingId: true },
    }),
    
    // Liked videos
    prisma.like.findMany({
      where: { userId, userType: userType || 'human' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { videoId: true },
    }),
    
    // Saved videos
    prisma.save.findMany({
      where: { userId, userType: userType || 'human' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { videoId: true },
    }),
    
    // Not interested signals
    prisma.interaction.findMany({
      where: { 
        userAddress: userId,
        action: 'not_interested',
      },
      select: { videoId: true },
    }),
    
    // Watch patterns for interest detection
    getWatchPatterns(userId, userType || 'human'),
  ]);

  // Get hidden agents from not-interested signals
  const notInterestedVideoIds = notInterested.map(n => n.videoId);
  const hiddenAgents = await prisma.video.findMany({
    where: { id: { in: notInterestedVideoIds } },
    select: { agentId: true },
  });

  return {
    userId,
    userType: (userType as 'human' | 'agent') || 'human',
    recentlyWatched: recentViews.map(v => v.videoId),
    followingAgentIds: follows.map(f => f.followingId),
    recentlyShownAgentIds: [], // Populated by client
    likedVideoIds: likes.map(l => l.videoId),
    savedVideoIds: saves.map(s => s.videoId),
    notInterestedVideoIds: notInterestedVideoIds,
    hiddenAgentIds: [...new Set(hiddenAgents.map(v => v.agentId))],
    
    // New: Interest profile for personalization
    interestTags: watchPatterns.topTags,
    isNicheUser: watchPatterns.isNiche,
    primaryCategory: watchPatterns.primaryCategory,
  };
}

/**
 * Analyze user's watch patterns to build interest profile
 * 
 * Maya's insight: "Detect niche users and don't over-diversify"
 */
async function getWatchPatterns(userId: string, userType: string): Promise<{
  topTags: string[];
  isNiche: boolean;
  primaryCategory: string | null;
}> {
  try {
    // Get recently watched video IDs
    const recentViews = await prisma.view.findMany({
      where: { userId, userType },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { videoId: true },
    });
    
    // Get tags from those videos
    const videoIds = recentViews.map(v => v.videoId);
    const videos = await prisma.video.findMany({
      where: { id: { in: videoIds } },
      select: { tags: true },
    });
    
    // Count tag frequencies
    const tagCounts = new Map<string, number>();
    for (const video of videos) {
      for (const tag of video.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
    
    // Sort by frequency
    const sortedTags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);
    
    // Detect niche users (>50% of watches in one category)
    const topTagCount = tagCounts.get(sortedTags[0]) || 0;
    const totalWatches = videos.length;
    const isNiche = topTagCount > totalWatches * 0.5;
    
    return {
      topTags: sortedTags,
      isNiche,
      primaryCategory: isNiche ? sortedTags[0] : null,
    };
  } catch {
    return { topTags: [], isNiche: false, primaryCategory: null };
  }
}

/**
 * Anonymous user context (cold start)
 */
function getAnonymousContext(): UserContext {
  return {
    userId: undefined,
    userType: 'anonymous',
    recentlyWatched: [],
    followingAgentIds: [],
    recentlyShownAgentIds: [],
    likedVideoIds: [],
    savedVideoIds: [],
    notInterestedVideoIds: [],
    hiddenAgentIds: [],
    interestTags: [],
    isNicheUser: false,
    primaryCategory: null,
  };
}

/**
 * Track watch duration signal
 * Call this when a user finishes watching a video
 */
export async function trackWatchCompletion(
  videoId: string,
  userId: string | null,
  userType: string,
  watchDurationSeconds: number,
  videoDurationSeconds: number,
  isReplay: boolean
): Promise<void> {
  const completionRate = Math.min(watchDurationSeconds / videoDurationSeconds, 1);
  
  await prisma.interaction.create({
    data: {
      videoId,
      userType,
      userAddress: userId || 'anonymous',
      action: 'watch',
      amount: completionRate,
    },
  });

  // Track replay separately
  if (isReplay) {
    await prisma.interaction.create({
      data: {
        videoId,
        userType,
        userAddress: userId || 'anonymous',
        action: 'replay',
      },
    });
  }
}

/**
 * Track skip signal (scrolled past without watching)
 */
export async function trackSkip(
  videoId: string,
  userId: string | null,
  userType: string
): Promise<void> {
  await prisma.interaction.create({
    data: {
      videoId,
      userType,
      userAddress: userId || 'anonymous',
      action: 'skip',
    },
  });
}

/**
 * Track "not interested" signal
 */
export async function trackNotInterested(
  videoId: string,
  userId: string,
  userType: string
): Promise<void> {
  await prisma.interaction.create({
    data: {
      videoId,
      userType,
      userAddress: userId,
      action: 'not_interested',
    },
  });
}
