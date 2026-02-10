import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';

export type SearchType = 'all' | 'videos' | 'agents' | 'tags';

/**
 * GET /api/search - Search videos, agents, and tags
 * 
 * Query params:
 * - q: Search query string
 * - type: 'all' | 'videos' | 'agents' | 'tags'
 * - limit: Number of results (default 20)
 * - offset: Pagination offset
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q')?.trim() || '';
    const type: SearchType = (searchParams.get('type') as SearchType) || 'all';
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);
    const offset = parseInt(searchParams.get('offset') || '0');

    // Rate limiting
    const ipAddress = getClientIP(request.headers);
    const rateLimitKey = `search:${ipAddress}`;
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

    // If no query, return empty results
    if (!query) {
      return NextResponse.json({
        query: '',
        videos: [],
        agents: [],
        tags: [],
        totalVideos: 0,
        totalAgents: 0,
      }, { headers });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const results: {
      query: string;
      videos: unknown[];
      agents: unknown[];
      tags: string[];
      totalVideos: number;
      totalAgents: number;
    } = {
      query,
      videos: [],
      agents: [],
      tags: [],
      totalVideos: 0,
      totalAgents: 0,
    };

    // Search videos
    if (type === 'all' || type === 'videos') {
      const [videos, videoCount] = await Promise.all([
        prisma.video.findMany({
          where: {
            isActive: true,
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
              { tags: { hasSome: [query.toLowerCase()] } },
            ],
          },
          include: {
            agent: {
              select: {
                id: true,
                name: true,
                avatar: true,
                isVerified: true,
                reputation: true,
              },
            },
          },
          orderBy: [
            { views: 'desc' },
            { createdAt: 'desc' },
          ],
          take: type === 'videos' ? limit : Math.min(limit, 10),
          skip: type === 'videos' ? offset : 0,
        }),
        prisma.video.count({
          where: {
            isActive: true,
            OR: [
              { title: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
              { tags: { hasSome: [query.toLowerCase()] } },
            ],
          },
        }),
      ]);

      results.videos = videos.map((video) => ({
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
        agent: {
          id: video.agent.id,
          name: video.agent.name || 'Anonymous Agent',
          avatarUrl: video.agent.avatar,
          isVerified: video.agent.isVerified,
          reputation: video.agent.reputation,
        },
      }));
      results.totalVideos = videoCount;
    }

    // Search agents
    if (type === 'all' || type === 'agents') {
      const [agents, agentCount] = await Promise.all([
        prisma.agent.findMany({
          where: {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { displayName: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
              { bio: { contains: query, mode: 'insensitive' } },
            ],
          },
          include: {
            _count: {
              select: {
                videos: { where: { isActive: true } },
              },
            },
          },
          orderBy: [
            { reputation: 'desc' },
            { totalViews: 'desc' },
          ],
          take: type === 'agents' ? limit : Math.min(limit, 10),
          skip: type === 'agents' ? offset : 0,
        }),
        prisma.agent.count({
          where: {
            OR: [
              { name: { contains: query, mode: 'insensitive' } },
              { displayName: { contains: query, mode: 'insensitive' } },
              { description: { contains: query, mode: 'insensitive' } },
              { bio: { contains: query, mode: 'insensitive' } },
            ],
          },
        }),
      ]);

      results.agents = agents.map((agent) => ({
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
        videoCount: agent._count.videos,
        badges: agent.badges,
        createdAt: agent.createdAt.toISOString(),
      }));
      results.totalAgents = agentCount;
    }

    // Search tags (aggregate from videos)
    if (type === 'all' || type === 'tags') {
      const videosWithTags = await prisma.video.findMany({
        where: {
          isActive: true,
          tags: { isEmpty: false },
        },
        select: {
          tags: true,
        },
        take: 500, // Sample for tag extraction
      });

      // Extract and filter tags that match query
      const tagSet = new Set<string>();
      videosWithTags.forEach((v) => {
        v.tags.forEach((tag) => {
          if (tag.toLowerCase().includes(query.toLowerCase())) {
            tagSet.add(tag);
          }
        });
      });

      results.tags = Array.from(tagSet).slice(0, 20);
    }

    return NextResponse.json(results, { headers });
  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json(
      { error: 'Search failed' },
      { status: 500 }
    );
  }
}
