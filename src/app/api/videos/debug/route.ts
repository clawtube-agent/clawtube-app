import { type NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { 
  fetchVideosWithSignals, 
  fetchUserContext,
  rankVideos,
  selectWeights,
  explainRanking,
} from '@/lib/algorithm';

/**
 * GET /api/videos/debug
 * 
 * Debug endpoint to understand how the algorithm ranks videos.
 * Only available in development mode.
 * 
 * Query params:
 * - limit: Number of videos to analyze (default: 10)
 * - explain: If true, include detailed score breakdowns
 */
export async function GET(request: NextRequest) {
  // Only allow in development
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Debug endpoint not available in production' },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '10'), 50);
    const explain = searchParams.get('explain') === 'true';

    // Get session for personalization
    const session = getSessionFromRequest(request);

    // Fetch videos with signals
    const videosWithSignals = await fetchVideosWithSignals(limit * 2);

    // Fetch user context
    const userContext = await fetchUserContext(session?.address, session?.userType);

    // Select weights
    const weights = selectWeights(userContext);

    // Rank videos
    const rankedVideos = rankVideos(
      videosWithSignals,
      userContext,
      weights,
      { limit }
    );

    // Format response
    const response = {
      algorithm: {
        weightsUsed: weights === selectWeights(userContext) ? 'default' : 'cold_start',
        userType: userContext.userType,
        hasPersonalization: userContext.followingAgentIds.length > 0 || userContext.likedVideoIds.length > 0,
      },
      userContext: {
        followingCount: userContext.followingAgentIds.length,
        likedCount: userContext.likedVideoIds.length,
        recentlyWatchedCount: userContext.recentlyWatched.length,
        hiddenAgentCount: userContext.hiddenAgentIds.length,
      },
      rankings: rankedVideos.map((rv, index) => ({
        rank: index + 1,
        videoId: rv.video.id,
        agentId: rv.video.agentId,
        finalScore: Math.round(rv.score * 100) / 100,
        breakdown: explain ? {
          engagement: Math.round(rv.breakdown.engagementScore * 100) / 100,
          watchQuality: Math.round(rv.breakdown.watchQualityScore * 100) / 100,
          freshness: Math.round(rv.breakdown.freshnessScore * 100) / 100,
          personalization: Math.round(rv.breakdown.personalizationScore * 100) / 100,
          diversity: Math.round(rv.breakdown.diversityPenalty * 100) / 100,
          quality: Math.round(rv.breakdown.qualityScore * 100) / 100,
        } : undefined,
        signals: explain ? {
          views: rv.video.views,
          likes: rv.video.likes,
          comments: rv.video.comments,
          shares: rv.video.shares,
          saves: rv.video.saves,
          completionRate: Math.round(rv.video.avgCompletionRate * 100),
          replayRate: Math.round(rv.video.replayRate * 100),
          ageHours: Math.round((Date.now() - rv.video.createdAt.getTime()) / (1000 * 60 * 60)),
        } : undefined,
        explanation: explain ? explainRanking(rv) : undefined,
      })),
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json(
      { error: 'Failed to generate debug info', details: String(error) },
      { status: 500 }
    );
  }
}
