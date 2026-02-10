import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// GET /api/profile/[id]/likes - Get liked videos by profile ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = Math.min(parseInt(searchParams.get('limit') || '21'), 50);

    // Get likes with associated videos
    const likes = await prisma.like.findMany({
      take: limit,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: 'desc' },
      where: {
        userId: id,
      },
    });

    // Get video IDs from likes
    const videoIds = likes.map(like => like.videoId);

    // Fetch videos
    const videos = await prisma.video.findMany({
      where: {
        id: { in: videoIds },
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

    // Create a map for ordering
    const videoMap = new Map(videos.map(v => [v.id, v]));

    // Return videos in the same order as likes
    const orderedVideos = videoIds
      .map(id => videoMap.get(id))
      .filter((v): v is NonNullable<typeof v> => v !== undefined);

    const nextCursor = likes.length === limit ? likes[likes.length - 1].id : null;

    return NextResponse.json({
      videos: orderedVideos,
      nextCursor,
    });
  } catch (error) {
    console.error('Get liked videos error:', error);
    return NextResponse.json(
      { error: 'Failed to get liked videos' },
      { status: 500 }
    );
  }
}
