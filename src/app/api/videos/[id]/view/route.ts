import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackEngagement } from '@/lib/analytics';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';

// POST /api/videos/[id]/view - Track a video view
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    const body = await request.json();

    // Optional auth — views can be anonymous
    const session = getSessionFromRequest(request);
    const userId = session?.address ?? body.userId ?? null;
    const userType = session?.userType ?? body.userType ?? 'anonymous';

    // Get IP address
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
                      request.headers.get('x-real-ip') ||
                      'unknown';

    // Rate limiting: 60 views per minute per IP
    const rateLimitKey = `view:${ipAddress}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60000,
      maxRequests: 60,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 60);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // Check for recent view from same user/IP (within last 5 minutes)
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

      // Track engagement
      trackEngagement('view', videoId, undefined, userType || 'anonymous', userId || ipAddress);
    }

    // Get updated view count
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: { views: true },
    });

    return NextResponse.json({
      success: true,
      views: video?.views || 0,
    }, { headers });
  } catch (error) {
    console.error('View tracking error:', error);
    return NextResponse.json(
      { error: 'Failed to track view' },
      { status: 500 }
    );
  }
}
