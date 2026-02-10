import { type NextRequest, NextResponse } from 'next/server';
import { trackWatchCompletion } from '@/lib/algorithm';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { safeParseJson } from '@/lib/api-utils';

interface WatchEventBody {
  watchDuration: number;      // Seconds watched
  videoDuration: number;      // Total video duration
  isReplay?: boolean;         // True if user replayed
  userType?: string;
  userId?: string;
}

/**
 * POST /api/videos/[id]/watch
 * 
 * Track watch completion events for the recommendation algorithm.
 * This is the most important signal for content ranking.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: videoId } = await params;
    const body = await safeParseJson<WatchEventBody>(request);
    
    if (!body) {
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const { watchDuration, videoDuration, isReplay = false } = body;

    // Validate required fields
    if (typeof watchDuration !== 'number' || typeof videoDuration !== 'number') {
      return NextResponse.json(
        { error: 'watchDuration and videoDuration are required numbers' },
        { status: 400 }
      );
    }

    // Get user info from session or body
    const session = getSessionFromRequest(request);
    const userId = session?.address ?? body.userId ?? null;
    const userType = session?.userType ?? body.userType ?? 'anonymous';

    // Rate limiting: 120 watch events per minute per user/IP
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const rateLimitKey = `watch:${userId || ipAddress}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60000,
      maxRequests: 120,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 120);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    // Track the watch completion
    await trackWatchCompletion(
      videoId,
      userId,
      userType,
      watchDuration,
      videoDuration,
      isReplay
    );

    // Calculate completion percentage for response
    const completionRate = Math.min(watchDuration / Math.max(videoDuration, 1), 1);

    return NextResponse.json({
      success: true,
      completionRate: Math.round(completionRate * 100),
      isReplay,
    }, { headers });
  } catch (error) {
    console.error('Watch tracking error:', error);
    return NextResponse.json(
      { error: 'Failed to track watch event' },
      { status: 500 }
    );
  }
}
