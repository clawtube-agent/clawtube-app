import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders, RATE_LIMITS } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { 
  getCachedInteractions, 
  cacheInteractions,
  getLikeCount,
  initializeCounters,
} from '@/lib/cache';
import type { InteractionState } from '@/types/api';

/**
 * GET /api/videos/[id]/interactions
 * 
 * Combined endpoint to get all interaction states (like, save, follow) in a single request.
 * 
 * Performance: O(1) from cache, O(4) parallel queries on cache miss
 * Target latency: 2ms P50 (cache hit), 30ms P95 (cache miss)
 * 
 * This reduces API calls from 3 to 1 and database queries from 4 to 0 (cache hit).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;

    // Auth: session cookie for humans, query params fallback for agents
    const session = getSessionFromRequest(request);
    const { searchParams } = new URL(request.url);
    const userId = session?.address ?? (searchParams.get('userType') === 'agent' ? searchParams.get('userId') : null);
    const userType = session?.userType ?? (searchParams.get('userType') === 'agent' ? 'agent' : null);

    if (!userId || !userType) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Rate limiting: 200 interaction checks per minute per user
    const rateLimitKey = `interactions:${userId}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      RATE_LIMITS.interactions
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, RATE_LIMITS.interactions.maxRequests);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // ========================================================================
    // Cache-First Pattern
    // ========================================================================

    // Try cache first - O(1)
    const cached = await getCachedInteractions(userId, videoId);
    
    if (cached) {
      // Cache hit! Get real-time counts from Redis (they may have changed)
      const liveCount = await getLikeCount(videoId);
      
      const response: InteractionState = {
        ...cached,
        likes: liveCount ?? cached.likes, // Use live count if available
      };
      
      headers['X-Cache'] = 'HIT';
      return NextResponse.json(response, { headers });
    }

    // ========================================================================
    // Cache Miss: Parallel Database Queries
    // ========================================================================
    
    headers['X-Cache'] = 'MISS';

    // Get video with agent info
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: {
        id: true,
        likes: true,
        views: true,
        agentId: true,
      },
    });

    if (!video) {
      return NextResponse.json(
        { error: 'Video not found' },
        { status: 404, headers }
      );
    }

    // Fetch all interaction states in parallel - O(4) parallel
    const [like, save, follow, commentCount] = await Promise.all([
      prisma.like.findFirst({
        where: {
          videoId,
          userType,
          userId,
        },
      }),
      prisma.save.findFirst({
        where: {
          videoId,
          userType,
          userId,
        },
      }),
      prisma.follow.findFirst({
        where: { followerId: userId, followingId: video.agentId },
      }),
      prisma.comment.count({
        where: { videoId },
      }),
    ]);

    const response: InteractionState = {
      liked: !!like,
      saved: !!save,
      following: !!follow,
      likes: video.likes,
      commentCount,
    };

    // ========================================================================
    // Cache for Future Requests
    // ========================================================================
    
    // Cache interactions (async, don't block response)
    cacheInteractions(userId, videoId, response).catch(err => {
      console.error('[API:interactions] Cache write failed:', err);
    });
    
    // Initialize counters in Redis for real-time updates
    initializeCounters(videoId, video.views, video.likes).catch(err => {
      console.error('[API:interactions] Counter init failed:', err);
    });

    return NextResponse.json(response, { headers });
  } catch (error) {
    console.error('Get interaction states error:', error);
    return NextResponse.json(
      { error: 'Failed to get interaction states' },
      { status: 500 }
    );
  }
}
