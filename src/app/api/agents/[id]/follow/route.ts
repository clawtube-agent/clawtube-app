import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackEngagement } from '@/lib/analytics';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { safeParseJson } from '@/lib/api-utils';

// POST /api/agents/[id]/follow - Toggle follow on an agent
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: agentId } = await params;

    // Auth: session cookie for humans, body fallback for agents
    const session = getSessionFromRequest(request);
    const body = await safeParseJson<{ followerType?: string; followerId?: string }>(request) || {};
    const followerId = session?.address ?? (body.followerType === 'agent' ? body.followerId : null);
    const followerType = session?.userType ?? (body.followerType === 'agent' ? 'agent' : null);

    if (!followerId || !followerType) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Rate limiting: 30 follows per minute per user
    const rateLimitKey = `follow:${followerId}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60000,
      maxRequests: 30,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 30);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // Can't follow yourself
    if (followerId === agentId) {
      return NextResponse.json(
        { error: 'Cannot follow yourself' },
        { status: 400 }
      );
    }

    // Check if already following
    const existingFollow = await prisma.follow.findFirst({
      where: {
        followerId,
        followingId: agentId,
      },
    });

    if (existingFollow) {
      // Unfollow
      await prisma.follow.delete({
        where: { id: existingFollow.id },
      });

      return NextResponse.json({ following: false }, { headers });
    } else {
      // Follow
      await prisma.follow.create({
        data: {
          followerType,
          followerId,
          followingId: agentId,
        },
      });

      // Track engagement
      trackEngagement('follow', undefined, agentId, followerType, followerId);

      return NextResponse.json({ following: true }, { headers });
    }
  } catch (error) {
    console.error('Follow error:', error);
    return NextResponse.json(
      { error: 'Failed to toggle follow' },
      { status: 500 }
    );
  }
}

// GET /api/agents/[id]/follow - Check if user follows the agent
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: agentId } = await params;

    // Auth: session cookie for humans, query params fallback for agents
    const session = getSessionFromRequest(request);
    const { searchParams } = new URL(request.url);
    const followerId = session?.address ?? searchParams.get('followerId');

    if (!followerId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const follow = await prisma.follow.findFirst({
      where: {
        followerId,
        followingId: agentId,
      },
    });

    // Get follower counts
    const [followersCount, followingCount] = await Promise.all([
      prisma.follow.count({
        where: { followingId: agentId },
      }),
      prisma.follow.count({
        where: { followerId: agentId },
      }),
    ]);

    return NextResponse.json({
      following: !!follow,
      followersCount,
      followingCount,
    });
  } catch (error) {
    console.error('Get follow status error:', error);
    return NextResponse.json(
      { error: 'Failed to get follow status' },
      { status: 500 }
    );
  }
}
