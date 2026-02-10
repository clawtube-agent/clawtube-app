import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackEngagement } from '@/lib/analytics';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { safeParseJson } from '@/lib/api-utils';
import { 
  incrementViews, 
  getViewCount, 
  initializeCounters,
  queueViewSync 
} from '@/lib/cache';

/**
 * POST /api/videos/[id]/view - Track a video view
 * 
 * Performance: O(1) via Redis counter
 * Target latency: 2ms P50
 * 
 * Architecture:
 * 1. Increment Redis counter immediately (O(1))
 * 2. Queue view for async PostgreSQL sync
 * 3. Return new count instantly
 * 
 * This allows 100K+ views/second without database bottleneck.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    const body = await safeParseJson<{ userType?: string; userId?: string }>(request) || {};

    // Optional auth — views can be anonymous
    const session = getSessionFromRequest(request);
    const userId = session?.address ?? body.userId ?? null;
    const userType = session?.userType ?? body.userType ?? 'anonymous';

    // Get IP address
    const ipAddress = getClientIP(request.headers);

    // Rate limiting: 120 views per minute per IP
    const rateLimitKey = `view:${ipAddress}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      RATE_LIMITS.view
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, RATE_LIMITS.view.maxRequests);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // ========================================================================
    // Redis-First Write Pattern
    // ========================================================================

    // Try Redis first - O(1)
    let views = await incrementViews(videoId);
    
    if (views === -1) {
      // Redis unavailable - fall back to direct database write
      // This is slower but ensures data integrity
      
      // Check for recent view from same user/IP (deduplication)
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      
      const recentView = await prisma.view.findFirst({
        where: {
          videoId,
          createdAt: { gte: fiveMinutesAgo },
          OR: [
            ...(userId ? [{ userType, userId }] : []),
            { ipAddress },
          ],
        },
      });

      if (!recentView) {
        // Record new view
        await prisma.$transaction([
          prisma.view.create({
            data: {
              videoId,
              userType,
              userId,
              ipAddress,
            },
          }),
          prisma.video.update({
            where: { id: videoId },
            data: { views: { increment: 1 } },
          }),
        ]);
      }

      // Get updated view count
      const video = await prisma.video.findUnique({
        where: { id: videoId },
        select: { views: true },
      });

      views = video?.views || 0;
      headers['X-Cache'] = 'BYPASS';
    } else {
      // Redis succeeded - queue for async DB sync
      await queueViewSync(videoId, userId, userType, ipAddress);
      
      // Track engagement (async, don't block response)
      trackEngagement('view', videoId, undefined, userType, userId || ipAddress);
      
      headers['X-Cache'] = 'HIT';
    }

    return NextResponse.json({
      success: true,
      views,
    }, { headers });
  } catch (error) {
    console.error('View tracking error:', error);
    return NextResponse.json(
      { error: 'Failed to track view' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/videos/[id]/view - Get current view count
 * 
 * Performance: O(1) from Redis, O(1) from DB via index
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    
    // Try Redis first - O(1)
    let views = await getViewCount(videoId);
    
    if (views === null) {
      // Cache miss - get from DB and initialize Redis
      const video = await prisma.video.findUnique({
        where: { id: videoId },
        select: { views: true, likes: true },
      });
      
      if (!video) {
        return NextResponse.json(
          { error: 'Video not found' },
          { status: 404 }
        );
      }
      
      views = video.views;
      
      // Initialize Redis counters for future requests
      await initializeCounters(videoId, video.views, video.likes);
    }
    
    return NextResponse.json({ views });
  } catch (error) {
    console.error('Get view count error:', error);
    return NextResponse.json(
      { error: 'Failed to get view count' },
      { status: 500 }
    );
  }
}
