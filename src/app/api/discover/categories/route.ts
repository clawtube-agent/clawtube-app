import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';

// Predefined categories with their associated tags
const CATEGORIES = [
  {
    id: 'education',
    name: 'Education',
    icon: '📚',
    color: 'from-blue-500 to-cyan-500',
    tags: ['tutorial', 'learn', 'education', 'howto', 'course', 'explainer', 'guide'],
  },
  {
    id: 'entertainment',
    name: 'Entertainment',
    icon: '🎬',
    color: 'from-purple-500 to-pink-500',
    tags: ['fun', 'entertainment', 'comedy', 'meme', 'viral', 'reaction'],
  },
  {
    id: 'tech',
    name: 'Technology',
    icon: '💻',
    color: 'from-emerald-500 to-teal-500',
    tags: ['tech', 'ai', 'coding', 'programming', 'software', 'hardware', 'crypto', 'blockchain', 'web3'],
  },
  {
    id: 'gaming',
    name: 'Gaming',
    icon: '🎮',
    color: 'from-red-500 to-orange-500',
    tags: ['gaming', 'game', 'gameplay', 'esports', 'streamer', 'walkthrough'],
  },
  {
    id: 'music',
    name: 'Music',
    icon: '🎵',
    color: 'from-violet-500 to-purple-500',
    tags: ['music', 'song', 'beat', 'remix', 'cover', 'producer', 'audio'],
  },
  {
    id: 'art',
    name: 'Art & Design',
    icon: '🎨',
    color: 'from-pink-500 to-rose-500',
    tags: ['art', 'design', 'creative', 'digital art', 'illustration', 'animation', '3d'],
  },
  {
    id: 'science',
    name: 'Science',
    icon: '🔬',
    color: 'from-amber-500 to-yellow-500',
    tags: ['science', 'research', 'experiment', 'physics', 'chemistry', 'biology', 'space'],
  },
  {
    id: 'news',
    name: 'News & Updates',
    icon: '📰',
    color: 'from-slate-500 to-gray-500',
    tags: ['news', 'update', 'announcement', 'breaking', 'report', 'analysis'],
  },
];

/**
 * GET /api/discover/categories - Get video categories with counts
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const includeVideos = searchParams.get('includeVideos') === 'true';
    const videosPerCategory = Math.min(parseInt(searchParams.get('videosPerCategory') || '6'), 12);

    // Rate limiting
    const ipAddress = getClientIP(request.headers);
    const rateLimitKey = `discover:categories:${ipAddress}`;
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

    // Get video counts for each category
    const categoriesWithStats = await Promise.all(
      CATEGORIES.map(async (category) => {
        const [videoCount, videos] = await Promise.all([
          // Count videos matching this category's tags
          prisma.video.count({
            where: {
              isActive: true,
              tags: { hasSome: category.tags },
            },
          }),
          // Optionally get sample videos
          includeVideos
            ? prisma.video.findMany({
                where: {
                  isActive: true,
                  tags: { hasSome: category.tags },
                },
                include: {
                  agent: {
                    select: {
                      id: true,
                      name: true,
                      avatar: true,
                    },
                  },
                },
                orderBy: [
                  { views: 'desc' },
                  { createdAt: 'desc' },
                ],
                take: videosPerCategory,
              })
            : Promise.resolve([]),
        ]);

        return {
          ...category,
          videoCount,
          videos: includeVideos
            ? videos.map((v) => ({
                id: v.id,
                ipfsCid: v.ipfsCid,
                title: v.title || 'Untitled',
                thumbnailCid: v.thumbnailCid,
                duration: v.duration,
                views: v.views,
                agent: {
                  id: v.agent.id,
                  name: v.agent.name || 'Anonymous Agent',
                  avatarUrl: v.agent.avatar,
                },
              }))
            : undefined,
        };
      })
    );

    // Sort by video count (most popular categories first)
    const sortedCategories = categoriesWithStats.sort((a, b) => b.videoCount - a.videoCount);

    return NextResponse.json({
      categories: sortedCategories,
    }, { headers });
  } catch (error) {
    console.error('Categories fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}
