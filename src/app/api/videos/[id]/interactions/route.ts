import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import type { InteractionState } from '@/types/api';

/**
 * GET /api/videos/[id]/interactions
 * Combined endpoint to get all interaction states (like, save, follow) in a single request.
 * This reduces the number of API calls from 3 to 1.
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

    // Rate limiting: 100 interaction checks per minute per user
    const rateLimitKey = `interactions:${userId}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60000,
      maxRequests: 100,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 100);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // Get video with agent info
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: {
        id: true,
        likes: true,
        agentId: true,
      },
    });

    if (!video) {
      return NextResponse.json(
        { error: 'Video not found' },
        { status: 404, headers }
      );
    }

    // Fetch all interaction states in parallel
    const [like, save, follow, commentCount] = await Promise.all([
      prisma.like.findUnique({
        where: {
          videoId_userType_userId: {
            videoId,
            userType,
            userId,
          },
        },
      }),
      prisma.save.findUnique({
        where: {
          videoId_userType_userId: {
            videoId,
            userType,
            userId,
          },
        },
      }),
      prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: userId,
            followingId: video.agentId,
          },
        },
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

    return NextResponse.json(response, { headers });
  } catch (error) {
    console.error('Get interaction states error:', error);
    return NextResponse.json(
      { error: 'Failed to get interaction states' },
      { status: 500 }
    );
  }
}
