import { type NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { getUserInbox, getTotalUnreadCount, searchConversations } from '@/lib/messaging';

/**
 * GET /api/inbox - Get user's inbox (conversation list)
 * 
 * Query params:
 * - limit: number of conversations to return (default: 20, max: 50)
 * - cursor: pagination cursor (conversation ID)
 * - search: search query for filtering conversations
 */
export async function GET(request: NextRequest) {
  try {
    // Auth required
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Rate limiting
    const ipAddress = getClientIP(request.headers);
    const rateLimitKey = `inbox:${session.address}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      RATE_LIMITS.videosList // Reuse similar limit
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, RATE_LIMITS.videosList.maxRequests);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);
    const cursor = searchParams.get('cursor') || undefined;
    const search = searchParams.get('search') || undefined;

    // Search mode
    if (search) {
      const conversations = await searchConversations(
        session.address,
        session.userType,
        search,
        limit
      );

      return NextResponse.json({ conversations, nextCursor: null }, { headers });
    }

    // Get inbox with pagination
    const { conversations, nextCursor } = await getUserInbox(
      session.address,
      session.userType,
      { limit, cursor }
    );

    // Get total unread count
    const totalUnread = await getTotalUnreadCount(session.address, session.userType);

    return NextResponse.json(
      {
        conversations,
        nextCursor,
        totalUnread,
      },
      { headers }
    );
  } catch (error) {
    console.error('[API:inbox] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inbox' },
      { status: 500 }
    );
  }
}
