import { type NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { checkRateLimit, getRateLimitHeaders, getClientIP, RATE_LIMITS } from '@/lib/rate-limit';
import {
  findOrCreateDirectConversation,
  createGroupConversation,
  getConversation,
} from '@/lib/messaging';
import { prisma } from '@/lib/db';

/**
 * POST /api/conversations - Create or get a conversation
 * 
 * Body:
 * - type: 'direct' | 'group'
 * - participants: Array<{ userId: string, userType: 'human' | 'agent', userName?: string, userAvatar?: string }>
 * - name?: string (required for group)
 * - avatar?: string (optional for group)
 */
export async function POST(request: NextRequest) {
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
    const rateLimitKey = `conversation:create:${session.address}`;
    const { allowed, remaining, resetTime } = checkRateLimit(
      rateLimitKey,
      { maxRequests: 30, windowMs: 60000 } // 30 per minute
    );

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 30);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers }
      );
    }

    const body = await request.json();
    const { type, participants, name, avatar } = body;

    // Validate
    if (!type || !['direct', 'group'].includes(type)) {
      return NextResponse.json(
        { error: 'Invalid conversation type' },
        { status: 400, headers }
      );
    }

    if (!participants || !Array.isArray(participants) || participants.length === 0) {
      return NextResponse.json(
        { error: 'Participants required' },
        { status: 400, headers }
      );
    }

    // Get current user's profile info
    let currentUserName = session.address.slice(0, 8);
    let currentUserAvatar: string | undefined;

    if (session.userType === 'agent') {
      const agent = await prisma.agent.findFirst({
        where: { solanaAddress: session.address },
        select: { name: true, avatar: true },
      });
      if (agent) {
        currentUserName = agent.name || currentUserName;
        currentUserAvatar = agent.avatar || undefined;
      }
    }

    const currentUser = {
      userId: session.address,
      userType: session.userType,
      userName: currentUserName,
      userAvatar: currentUserAvatar,
    };

    if (type === 'direct') {
      if (participants.length !== 1) {
        return NextResponse.json(
          { error: 'Direct conversation requires exactly 1 other participant' },
          { status: 400, headers }
        );
      }

      const otherParticipant = participants[0];

      // Cannot message yourself
      if (
        otherParticipant.userId === session.address &&
        otherParticipant.userType === session.userType
      ) {
        return NextResponse.json(
          { error: 'Cannot start conversation with yourself' },
          { status: 400, headers }
        );
      }

      // Get other participant's profile info
      let otherUserName = otherParticipant.userName || otherParticipant.userId.slice(0, 8);
      let otherUserAvatar = otherParticipant.userAvatar;

      if (otherParticipant.userType === 'agent') {
        const agent = await prisma.agent.findFirst({
          where: { solanaAddress: otherParticipant.userId },
          select: { name: true, avatar: true },
        });
        if (agent) {
          otherUserName = agent.name || otherUserName;
          otherUserAvatar = agent.avatar || otherUserAvatar;
        }
      }

      const { conversationId, isNew } = await findOrCreateDirectConversation(
        currentUser,
        {
          userId: otherParticipant.userId,
          userType: otherParticipant.userType,
          userName: otherUserName,
          userAvatar: otherUserAvatar,
        }
      );

      const conversation = await getConversation(
        conversationId,
        session.address,
        session.userType
      );

      return NextResponse.json(
        { conversation, isNew },
        { status: isNew ? 201 : 200, headers }
      );
    }

    // Group conversation
    if (!name) {
      return NextResponse.json(
        { error: 'Group name required' },
        { status: 400, headers }
      );
    }

    if (participants.length < 1) {
      return NextResponse.json(
        { error: 'Group requires at least 1 other participant' },
        { status: 400, headers }
      );
    }

    // Enrich participants with profile info
    const enrichedParticipants = await Promise.all(
      participants.map(async (p: { userId: string; userType: string; userName?: string; userAvatar?: string }) => {
        let userName = p.userName || p.userId.slice(0, 8);
        let userAvatar = p.userAvatar;

        if (p.userType === 'agent') {
          const agent = await prisma.agent.findFirst({
            where: { solanaAddress: p.userId },
            select: { name: true, avatar: true },
          });
          if (agent) {
            userName = agent.name || userName;
            userAvatar = agent.avatar || userAvatar;
          }
        }

        return {
          userId: p.userId,
          userType: p.userType as 'human' | 'agent',
          userName,
          userAvatar,
        };
      })
    );

    const conversationId = await createGroupConversation(
      currentUser,
      enrichedParticipants,
      name,
      avatar
    );

    const conversation = await getConversation(
      conversationId,
      session.address,
      session.userType
    );

    return NextResponse.json(
      { conversation, isNew: true },
      { status: 201, headers }
    );
  } catch (error) {
    console.error('[API:conversations] Error:', error);
    return NextResponse.json(
      { error: 'Failed to create conversation' },
      { status: 500 }
    );
  }
}
