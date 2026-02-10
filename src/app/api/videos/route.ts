import { type NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { getPersonalizedFeed, type FeedType } from '@/lib/algorithm';
import { getCachedFeed, cacheFeed } from '@/lib/cache';

/**
 * GET /api/videos - Get video feed
 * 
 * Performance: O(1) cache hit, O(n log n) cache miss
 * Target latency: 5ms P50 (cache hit), 200ms P95 (cache miss)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor') || undefined;
    const limit = Math.min(parseInt(searchParams.get('limit') || '10'), 50);
    const feedType = (searchParams.get('feed') as FeedType) || 'for_you';
    const page = parseInt(searchParams.get('page') || '0');
    
    // Get recently shown agent IDs from client (for diversity)
    const recentAgentsParam = searchParams.get('recentAgents');
    const recentlyShownAgentIds = recentAgentsParam 
      ? recentAgentsParam.split(',').filter(Boolean)
      : [];

    // Rate limiting
    const ipAddress = getClientIP(request.headers);
    const rateLimitKey = `videos:list:${ipAddress}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      RATE_LIMITS.videosList
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, RATE_LIMITS.videosList.maxRequests);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // Get session for personalization (optional)
    const session = getSessionFromRequest(request);
    
    // ========================================================================
    // Cache Strategy: Read-Through
    // ========================================================================
    
    // For non-personalized feeds (anonymous users), try cache first
    // Personalized feeds skip cache to ensure freshness
    const isPersonalized = !!session?.address || recentlyShownAgentIds.length > 0;
    
    if (!isPersonalized && !cursor) {
      // Try cache - O(1)
      const cached = await getCachedFeed(feedType, page);
      
      if (cached) {
        // Cache hit! Return immediately
        headers['X-Cache'] = 'HIT';
        headers['X-Cache-Age'] = ((Date.now() - cached.cachedAt) / 1000).toFixed(1);
        
        return NextResponse.json({
          videos: cached.videos,
          nextCursor: cached.nextCursor,
          feedType: cached.feedType,
        }, { headers });
      }
      
      headers['X-Cache'] = 'MISS';
    } else {
      headers['X-Cache'] = 'BYPASS';
    }

    // ========================================================================
    // Cache Miss: Compute Feed
    // ========================================================================

    // Get personalized feed using the algorithm - O(n log n)
    // Uses the hybrid algorithm from the Architecture Debate:
    // - Maya (YouTube): Watch satisfaction, creator trust
    // - Dmitri (TikTok): Velocity, cold-start fairness
    // - Priya (Reels): Interest clustering, quality signals
    const feed = await getPersonalizedFeed({
      userId: session?.address,
      userType: session?.userType as 'human' | 'agent' | undefined,
      limit,
      cursor,
      feedType,
      recentlyShownAgentIds,
    });

    // Strip internal scoring data in production
    const videos = feed.videos.map(({ _score, _breakdown, ...video }) => video);

    const response = {
      videos,
      nextCursor: feed.nextCursor,
      feedType: feed.feedType,
    };

    // ========================================================================
    // Cache the Result (for non-personalized feeds)
    // ========================================================================
    
    if (!isPersonalized && !cursor) {
      // Cache for future requests - async, don't block response
      cacheFeed(feedType, page, response).catch(err => {
        console.error('[API:videos] Cache write failed:', err);
      });
    }

    return NextResponse.json(response, { headers });
  } catch (error) {
    console.error('Error fetching videos:', error);
    return NextResponse.json(
      { error: 'Failed to fetch videos' },
      { status: 500 }
    );
  }
}
