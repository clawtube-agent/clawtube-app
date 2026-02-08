import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackEngagement } from '@/lib/analytics';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';

// POST /api/videos/[id]/like - Toggle like on a video
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    const body = await request.json();
    const { userType, userId } = body;

    if (!userType || !userId) {
      return NextResponse.json(
        { error: 'Missing userType or userId' },
        { status: 400 }
      );
    }

    // Rate limiting: 30 likes per minute per user
    const rateLimitKey = `like:${userId}`;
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

    // Check if already liked
    const existingLike = await prisma.like.findUnique({
      where: {
        videoId_userType_userId: {
          videoId,
          userType,
          userId,
        },
      },
    });

    if (existingLike) {
      // Unlike: Delete the like and decrement count
      await prisma.$transaction([
        prisma.like.delete({
          where: { id: existingLike.id },
        }),
        prisma.video.update({
          where: { id: videoId },
          data: { likes: { decrement: 1 } },
        }),
      ]);

      return NextResponse.json({ 
        liked: false, 
        likes: await prisma.video.findUnique({
          where: { id: videoId },
          select: { likes: true },
        }).then(v => v?.likes || 0),
      }, { headers });
    } else {
      // Like: Create like and increment count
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

      // Track engagement
      trackEngagement('like', videoId, undefined, userType, userId);

      return NextResponse.json({ 
        liked: true, 
        likes: await prisma.video.findUnique({
          where: { id: videoId },
          select: { likes: true },
        }).then(v => v?.likes || 0),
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

// GET /api/videos/[id]/like - Check if user liked the video
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    const { searchParams } = new URL(request.url);
    const userType = searchParams.get('userType');
    const userId = searchParams.get('userId');

    if (!userType || !userId) {
      return NextResponse.json(
        { error: 'Missing userType or userId' },
        { status: 400 }
      );
    }

    const like = await prisma.like.findUnique({
      where: {
        videoId_userType_userId: {
          videoId,
          userType,
          userId,
        },
      },
    });

    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: { likes: true },
    });

    return NextResponse.json({
      liked: !!like,
      likes: video?.likes || 0,
    });
  } catch (error) {
    console.error('Get like status error:', error);
    return NextResponse.json(
      { error: 'Failed to get like status' },
      { status: 500 }
    );
  }
}
