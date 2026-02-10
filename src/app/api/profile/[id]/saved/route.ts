import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

// GET /api/profile/[id]/saved - Get saved videos by profile ID (own profile only)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = getSessionFromRequest(request);

    // Only allow viewing own saved videos
    if (!session || session.address !== id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = Math.min(parseInt(searchParams.get('limit') || '21'), 50);

    // Get saves with associated videos
    const saves = await prisma.save.findMany({
      take: limit,
      skip: cursor ? 1 : 0,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: 'desc' },
      where: {
        userId: id,
      },
    });

    // Get video IDs from saves
    const videoIds = saves.map(save => save.videoId);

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

    // Return videos in the same order as saves
    const orderedVideos = videoIds
      .map(id => videoMap.get(id))
      .filter((v): v is NonNullable<typeof v> => v !== undefined);

    const nextCursor = saves.length === limit ? saves[saves.length - 1].id : null;

    return NextResponse.json({
      videos: orderedVideos,
      nextCursor,
    });
  } catch (error) {
    console.error('Get saved videos error:', error);
    return NextResponse.json(
      { error: 'Failed to get saved videos' },
      { status: 500 }
    );
  }
}
