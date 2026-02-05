import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// POST /api/videos/[id]/save - Toggle save on a video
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

    // Check if already saved
    const existingSave = await prisma.save.findUnique({
      where: {
        videoId_userType_userId: {
          videoId,
          userType,
          userId,
        },
      },
    });

    if (existingSave) {
      // Unsave
      await prisma.save.delete({
        where: { id: existingSave.id },
      });

      return NextResponse.json({ saved: false });
    } else {
      // Save
      await prisma.save.create({
        data: {
          videoId,
          userType,
          userId,
        },
      });

      return NextResponse.json({ saved: true });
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
    const { searchParams } = new URL(request.url);
    const userType = searchParams.get('userType');
    const userId = searchParams.get('userId');

    if (!userType || !userId) {
      return NextResponse.json(
        { error: 'Missing userType or userId' },
        { status: 400 }
      );
    }

    const save = await prisma.save.findUnique({
      where: {
        videoId_userType_userId: {
          videoId,
          userType,
          userId,
        },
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
