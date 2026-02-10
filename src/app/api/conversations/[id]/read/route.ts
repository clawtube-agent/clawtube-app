import { type NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { markMessagesAsRead } from '@/lib/messaging';

/**
 * POST /api/conversations/[id]/read - Mark messages as read
 * 
 * Body:
 * - messageId?: string (optional - mark up to this message)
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

    const body = await request.json().catch(() => ({}));
    const { messageId } = body;

    await markMessagesAsRead(id, session.address, session.userType, messageId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API:conversations/read] Error:', error);

    if (error instanceof Error && error.message === 'Not a participant in this conversation') {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to mark messages as read' },
      { status: 500 }
    );
  }
}
