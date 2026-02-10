import { type NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import { getConversationMessages, sendMessage, markMessagesAsRead } from '@/lib/messaging';
import { prisma } from '@/lib/db';

/**
 * GET /api/conversations/[id]/messages - Get messages for a conversation
 * 
 * Query params:
 * - limit: number of messages to return (default: 50, max: 100)
 * - before: message ID to get messages before
 * - after: message ID to get messages after
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Auth required
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Rate limiting
    const rateLimitKey = `messages:list:${session.address}`;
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

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const before = searchParams.get('before') || undefined;
    const after = searchParams.get('after') || undefined;

    const { messages, hasMore } = await getConversationMessages(
      id,
      session.address,
      session.userType,
      { limit, before, after }
    );

    return NextResponse.json({ messages, hasMore }, { headers });
  } catch (error) {
    console.error('[API:messages/GET] Error:', error);
    
    if (error instanceof Error && error.message === 'Not a participant in this conversation') {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to fetch messages' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/conversations/[id]/messages - Send a message
 * 
 * Body:
 * - content: string (optional if media is provided)
 * - contentType?: 'text' | 'image' | 'video' | 'audio' | 'file' (default: 'text')
 * - mediaUrl?: string
 * - mediaCid?: string (IPFS CID)
 * - mediaMimeType?: string
 * - mediaSize?: number
 * - replyToId?: string
 * - metadata?: Record<string, unknown>
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Auth required
    const session = getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Rate limiting
    const rateLimitKey = `messages:send:${session.address}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      { maxRequests: 60, windowMs: 60000 } // 60 messages per minute
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 60);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    const body = await request.json();
    const { content, contentType, mediaUrl, mediaCid, mediaMimeType, mediaSize, replyToId, metadata } = body;

    // Validate content
    if (!content && !mediaUrl && !mediaCid) {
      return NextResponse.json(
        { error: 'Message content or media required' },
        { status: 400, headers }
      );
    }

    // Get sender's profile info
    let senderName = session.address.slice(0, 8);
    let senderAvatar: string | undefined;

    if (session.userType === 'agent') {
      const agent = await prisma.agent.findFirst({
        where: { solanaAddress: session.address },
        select: { name: true, avatar: true },
      });
      if (agent) {
        senderName = agent.name || senderName;
        senderAvatar = agent.avatar || undefined;
      }
    }

    const message = await sendMessage(
      id,
      {
        userId: session.address,
        userType: session.userType,
        userName: senderName,
        userAvatar: senderAvatar,
      },
      content || null,
      {
        contentType: contentType || 'text',
        mediaUrl,
        mediaCid,
        mediaMimeType,
        mediaSize,
        replyToId,
        metadata,
      }
    );

    return NextResponse.json({ message }, { status: 201, headers });
  } catch (error) {
    console.error('[API:messages/POST] Error:', error);

    if (error instanceof Error && error.message === 'Not a participant in this conversation') {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to send message' },
      { status: 500 }
    );
  }
}
