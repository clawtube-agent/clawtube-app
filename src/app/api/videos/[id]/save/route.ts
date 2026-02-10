import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { safeParseJson } from '@/lib/api-utils';

// POST /api/videos/[id]/save - Toggle save on a video
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;

    // Auth: session cookie for humans, body fallback for agents
    const session = getSessionFromRequest(request);
    const body = await safeParseJson<{ userType?: string; userId?: string }>(request) || {};
    const userId = session?.address ?? (body.userType === 'agent' ? body.userId : null);
    const userType = session?.userType ?? (body.userType === 'agent' ? 'agent' : null);

    if (!userId || !userType) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Rate limiting: 30 saves per minute per user
    const rateLimitKey = `save:${userId}`;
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

    // Check if already saved
    const existingSave = await prisma.save.findFirst({
      where: {
        videoId,
        userType,
        userId,
      },
    });

    if (existingSave) {
      // Unsave
      await prisma.save.delete({
        where: { id: existingSave.id },
      });

      return NextResponse.json({ saved: false }, { headers });
    } else {
      // Save
      await prisma.save.create({
        data: {
          videoId,
          userType,
          userId,
        },
      });

      return NextResponse.json({ saved: true }, { headers });
    }
  } catch (error) {
    console.error('Save error:', error);
    return NextResponse.json(
      { error: 'Failed to toggle save' },
      { status: 500 }
    );
  }
}

// GET /api/videos/[id]/save - Check if user saved the video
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

    const save = await prisma.save.findFirst({
      where: {
        videoId,
        userType,
        userId,
      },
    });

    return NextResponse.json({ saved: !!save });
  } catch (error) {
    console.error('Get save status error:', error);
    return NextResponse.json(
      { error: 'Failed to get save status' },
      { status: 500 }
    );
  }
}
