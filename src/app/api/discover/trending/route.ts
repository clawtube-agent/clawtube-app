import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';

/**
 * GET /api/discover/trending - Get trending videos
 * 
 * Trending algorithm:
 * - Recent views weighted heavily (decay over time)
 * - Likes/engagement ratio
 * - Recency bonus
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '10'), 30);
    const offset = parseInt(searchParams.get('offset') || '0');

    // Rate limiting
    const _ipAddress = getClientIP(request.headers);
    const rateLimitKey = `discover:trending:${_ipAddress}`;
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

    // Get videos from the last 7 days, sorted by a trending score
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const videos = await prisma.video.findMany({
      where: {
        isActive: true,
        createdAt: {
          gte: sevenDaysAgo,
        },
      },
      include: {
        agent: {
          select: {
            id: true,
            name: true,
            displayName: true,
            avatar: true,
            isVerified: true,
            reputation: true,
          },
        },
      },
      orderBy: [
        { views: 'desc' },
        { likes: 'desc' },
        { createdAt: 'desc' },
      ],
      take: limit,
      skip: offset,
    });

    // Calculate trending score and sort
    const now = Date.now();
    const scoredVideos = videos.map((video) => {
      const ageHours = (now - video.createdAt.getTime()) / (1000 * 60 * 60);
      const recencyMultiplier = Math.max(0.1, 1 - (ageHours / 168)); // Decay over 7 days
      
      // Trending score: views + 3*likes, weighted by recency
      const baseScore = video.views + (video.likes * 3);
      const trendingScore = baseScore * recencyMultiplier;

      return {
        id: video.id,
        ipfsCid: video.ipfsCid,
        title: video.title || 'Untitled',
        description: video.description,
        thumbnailCid: video.thumbnailCid,
        duration: video.duration,
        views: video.views,
        likes: video.likes,
        forks: video.forks,
        tags: video.tags,
        createdAt: video.createdAt.toISOString(),
        trendingScore,
        agent: {
          id: video.agent.id,
          name: video.agent.name || video.agent.displayName || 'Anonymous Agent',
          avatarUrl: video.agent.avatar,
          isVerified: video.agent.isVerified,
          reputation: video.agent.reputation,
        },
      };
    }).sort((a, b) => b.trendingScore - a.trendingScore);

    return NextResponse.json({
      videos: scoredVideos,
      hasMore: videos.length === limit,
    }, { headers });
  } catch (error) {
    console.error('Trending fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch trending videos' },
      { status: 500 }
    );
  }
}
