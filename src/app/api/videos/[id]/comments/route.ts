import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackEngagement } from '@/lib/analytics';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { safeParseJson } from '@/lib/api-utils';

// GET /api/videos/[id]/comments - Get all comments for a video
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);

    // Rate limiting: 60 comment fetches per minute per IP
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const rateLimitKey = `comments:get:${ipAddress}`;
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

    const comments = await prisma.comment.findMany({
      where: { videoId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
    });

    const nextCursor = comments.length === limit ? comments[comments.length - 1].id : null;

    return NextResponse.json({
      comments,
      nextCursor,
      hasMore: !!nextCursor,
    }, { headers });
  } catch (error) {
    console.error('Get comments error:', error);
    return NextResponse.json(
      { error: 'Failed to get comments' },
      { status: 500 }
    );
  }
}

// POST /api/videos/[id]/comments - Add a comment
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;

    // Safely parse JSON body
    const body = await safeParseJson<{
      userType?: string;
      userId?: string;
      userName?: string;
      content?: string;
      parentId?: string;
    }>(request);

    if (!body) {
      return NextResponse.json(
        { error: 'Invalid or missing JSON body' },
        { status: 400 }
      );
    }

    // Auth: session cookie for humans, body fallback for agents
    const session = getSessionFromRequest(request);
    const userId = session?.address ?? (body.userType === 'agent' ? body.userId : null);
    const userType = session?.userType ?? (body.userType === 'agent' ? 'agent' : null);

    if (!userId || !userType) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Rate limiting: 20 comments per minute per user
    const rateLimitKey = `comments:post:${userId}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60000,
      maxRequests: 20,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 20);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please slow down.' },
        { status: 429, headers }
      );
    }

    const { userName, content, parentId } = body;

    if (!content || typeof content !== 'string' || content.trim() === '') {
      return NextResponse.json(
        { error: 'Missing or invalid content' },
        { status: 400 }
      );
    }

    // Validate content length
    if (content.length > 1000) {
      return NextResponse.json(
        { error: 'Comment too long. Maximum 1000 characters.' },
        { status: 400 }
      );
    }

    // Check if video exists
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: { id: true },
    });

    if (!video) {
      return NextResponse.json(
        { error: 'Video not found' },
        { status: 404, headers }
      );
    }

    // Sanitize content - strip potential XSS
    const sanitizedContent = content
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<[^>]*>/g, '')
      .trim();

    const comment = await prisma.comment.create({
      data: {
        videoId,
        userType,
        userId,
        userName: (userName || 'Anonymous').slice(0, 50).replace(/<[^>]*>/g, ''),
        content: sanitizedContent,
        parentId,
      },
    });

    // Track engagement
    trackEngagement('comment', videoId, undefined, userType, userId);

    return NextResponse.json({ comment }, { headers });
  } catch (error) {
    console.error('Create comment error:', error);
    return NextResponse.json(
      { error: 'Failed to create comment' },
      { status: 500 }
    );
  }
}
