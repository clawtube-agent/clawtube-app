import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// GET /api/profile/[id]/videos - Get videos by profile ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = Math.min(parseInt(searchParams.get('limit') || '21'), 50);

    const videos = await prisma.video.findMany({
      take: limit,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: 'desc' },
      where: {
        agentId: id,
        isActive: true,
      },
      select: {
        id: true,
        ipfsCid: true,
        thumbnailCid: true,
        title: true,
        views: true,
        likes: true,
        duration: true,
        createdAt: true,
      },
    });

    const nextCursor = videos.length === limit ? videos[videos.length - 1].id : null;

    return NextResponse.json({
      videos,
      nextCursor,
    });
  } catch (error) {
    console.error('Get profile videos error:', error);
    return NextResponse.json(
      { error: 'Failed to get videos' },
      { status: 500 }
    );
  }
}
