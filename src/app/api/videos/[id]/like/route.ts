import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackEngagement } from '@/lib/analytics';
import { checkRateLimit, getRateLimitHeaders, RATE_LIMITS } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { safeParseJson } from '@/lib/api-utils';
import {
  hasUserLiked,
  setUserLiked,
  incrementLikes,
  decrementLikes,
  getLikeCount,
  invalidateInteractions,
  queueLikeSync,
  initializeCounters,
} from '@/lib/cache';

/**
 * POST /api/videos/[id]/like - Toggle like on a video
 * 
 * Performance: O(1) via Redis
 * Target latency: 3ms P50
 * 
 * Architecture:
 * 1. Check like state in Redis (O(1))
 * 2. Toggle state in Redis (O(1))
 * 3. Update like counter in Redis (O(1))
 * 4. Queue for async PostgreSQL sync
 * 5. Invalidate user interactions cache
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;

    // Auth: session cookie for humans, body fallback for agents
    const session = getSessionFromRequest(request);
    const body = await safeParseJson<{ userType?: string; userId?: string }>(request) || {};
    const userId = session?.address ?? (body.userType === 'agent' ? body.userId : null);
    const userType = session?.userType ?? (body.userType === 'agent' ? 'agent' : null);

    if (!userId || !userType) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Rate limiting: 60 likes per minute per user
    const rateLimitKey = `like:${userId}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      RATE_LIMITS.like
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, RATE_LIMITS.like.maxRequests);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // ========================================================================
    // Redis-First Pattern with Async DB Sync
    // ========================================================================

    // Check if user already liked (Redis first)
    let alreadyLiked = await hasUserLiked(videoId, userType, userId);
    let likes: number;
    
    // If Redis doesn't have the state, check DB and populate cache
    if (alreadyLiked === null) {
      const existingLike = await prisma.like.findFirst({
        where: {
          videoId,
          userType,
          userId,
        },
      });
      
      alreadyLiked = !!existingLike;
      
      // Populate cache for next time
      if (alreadyLiked) {
        await setUserLiked(videoId, userType, userId, true);
      }
    }

    if (alreadyLiked) {
      // ====================================================================
      // Unlike: Remove like
      // ====================================================================
      
      // Update Redis state first (O(1))
      await setUserLiked(videoId, userType, userId, false);
      likes = await decrementLikes(videoId);
      
      if (likes === -1) {
        // Redis unavailable - direct DB operation
        await prisma.$transaction([
          prisma.like.deleteMany({
            where: {
              videoId,
              userType,
              userId,
            },
          }),
          prisma.video.update({
            where: { id: videoId },
            data: { likes: { decrement: 1 } },
          }),
        ]);

        const video = await prisma.video.findUnique({
          where: { id: videoId },
          select: { likes: true },
        });
        
        likes = video?.likes || 0;
        headers['X-Cache'] = 'BYPASS';
      } else {
        // Queue for async DB sync
        await queueLikeSync(videoId, userId, userType, 'unlike');
        headers['X-Cache'] = 'HIT';
      }

      // Invalidate user interactions cache
      await invalidateInteractions(userId, videoId);

      return NextResponse.json({
        liked: false,
        likes: Math.max(0, likes),
      }, { headers });
    } else {
      // ====================================================================
      // Like: Add like
      // ====================================================================
      
      // Update Redis state first (O(1))
      await setUserLiked(videoId, userType, userId, true);
      likes = await incrementLikes(videoId);
      
      if (likes === -1) {
        // Redis unavailable - direct DB operation
        await prisma.$transaction([
          prisma.like.create({
            data: {
              videoId,
              userType,
              userId,
            },
          }),
          prisma.video.update({
            where: { id: videoId },
            data: { likes: { increment: 1 } },
          }),
        ]);

        const video = await prisma.video.findUnique({
          where: { id: videoId },
          select: { likes: true },
        });
        
        likes = video?.likes || 0;
        headers['X-Cache'] = 'BYPASS';
      } else {
        // Queue for async DB sync
        await queueLikeSync(videoId, userId, userType, 'like');
        
        // Track engagement (async)
        trackEngagement('like', videoId, undefined, userType, userId);
        
        headers['X-Cache'] = 'HIT';
      }

      // Invalidate user interactions cache
      await invalidateInteractions(userId, videoId);

      return NextResponse.json({
        liked: true,
        likes,
      }, { headers });
    }
  } catch (error) {
    console.error('Like error:', error);
    return NextResponse.json(
      { error: 'Failed to toggle like' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/videos/[id]/like - Check if user liked the video
 * 
 * Performance: O(1) from Redis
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

    // Try Redis first - O(1)
    let liked = await hasUserLiked(videoId, userType, userId);
    let likes = await getLikeCount(videoId);
    
    const headers: Record<string, string> = {};
    
    if (liked === null || likes === null) {
      // Cache miss - fetch from DB
      const [like, video] = await Promise.all([
        prisma.like.findFirst({
          where: {
            videoId,
            userType,
            userId,
          },
        }),
        prisma.video.findUnique({
          where: { id: videoId },
          select: { likes: true, views: true },
        }),
      ]);

      liked = !!like;
      likes = video?.likes || 0;
      
      // Populate cache for next time
      if (liked) {
        await setUserLiked(videoId, userType, userId, true);
      }
      if (video) {
        await initializeCounters(videoId, video.views, video.likes);
      }
      
      headers['X-Cache'] = 'MISS';
    } else {
      headers['X-Cache'] = 'HIT';
    }

    return NextResponse.json({
      liked,
      likes,
    }, { headers });
  } catch (error) {
    console.error('Get like status error:', error);
    return NextResponse.json(
      { error: 'Failed to get like status' },
      { status: 500 }
    );
  }
}
