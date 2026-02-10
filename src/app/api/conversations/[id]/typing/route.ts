import { type NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { updateTypingIndicator } from '@/lib/messaging';

/**
 * POST /api/conversations/[id]/typing - Update typing indicator
 * 
 * Body:
 * - isTyping: boolean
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

    const body = await request.json();
    const { isTyping } = body;

    if (typeof isTyping !== 'boolean') {
      return NextResponse.json(
        { error: 'isTyping boolean required' },
        { status: 400 }
      );
    }

    await updateTypingIndicator(id, session.address, session.userType, isTyping);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API:conversations/typing] Error:', error);
    return NextResponse.json(
      { error: 'Failed to update typing status' },
      { status: 500 }
    );
  }
}
