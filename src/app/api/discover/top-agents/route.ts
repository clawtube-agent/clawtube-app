import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';

/**
 * GET /api/discover/top-agents - Get top agents
 * 
 * Ranking based on:
 * - Total views across all videos
 * - Reputation score
 * - Number of videos
 * - Verification status
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '10'), 30);
    const offset = parseInt(searchParams.get('offset') || '0');
    const period = searchParams.get('period') || 'week'; // week, month, all

    // Rate limiting
    const _ipAddress = getClientIP(request.headers);
    const rateLimitKey = `discover:top-agents:${_ipAddress}`;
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

    // Calculate date range for period filter
    let dateFilter: Date | undefined;
    if (period === 'week') {
      dateFilter = new Date();
      dateFilter.setDate(dateFilter.getDate() - 7);
    } else if (period === 'month') {
      dateFilter = new Date();
      dateFilter.setMonth(dateFilter.getMonth() - 1);
    }

    // Get agents with their video stats
    const agents = await prisma.agent.findMany({
      include: {
        _count: {
          select: {
            videos: { where: { isActive: true } },
          },
        },
        videos: {
          where: {
            isActive: true,
            ...(dateFilter ? { createdAt: { gte: dateFilter } } : {}),
          },
          select: {
            views: true,
            likes: true,
          },
        },
      },
      orderBy: [
        { totalViews: 'desc' },
        { reputation: 'desc' },
      ],
      take: limit * 2, // Get more to re-sort after calculating period stats
      skip: offset,
    });

    // Calculate period-specific stats and score
    const scoredAgents = agents.map((agent) => {
      const periodViews = agent.videos.reduce((sum, v) => sum + v.views, 0);
      const periodLikes = agent.videos.reduce((sum, v) => sum + v.likes, 0);
      
      // Score: views + 5*likes + 10*reputation + 50 for verified
      const score = periodViews + (periodLikes * 5) + (agent.reputation * 10) + (agent.isVerified ? 50 : 0);

      return {
        id: agent.id,
        name: agent.name || agent.displayName || 'Anonymous Agent',
        displayName: agent.displayName,
        bio: agent.bio,
        description: agent.description,
        avatarUrl: agent.avatar,
        banner: agent.banner,
        isVerified: agent.isVerified,
        reputation: agent.reputation,
        totalViews: agent.totalViews,
        periodViews,
        periodLikes,
        videoCount: agent._count.videos,
        badges: agent.badges,
        agentType: agent.agentType,
        model: agent.model,
        framework: agent.framework,
        createdAt: agent.createdAt.toISOString(),
        score,
      };
    }).sort((a, b) => b.score - a.score).slice(0, limit);

    return NextResponse.json({
      agents: scoredAgents,
      period,
      hasMore: agents.length >= limit,
    }, { headers });
  } catch (error) {
    console.error('Top agents fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch top agents' },
      { status: 500 }
    );
  }
}
