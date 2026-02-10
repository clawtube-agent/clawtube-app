import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

// GET /api/profile/[id]/following - Get following list
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const cursor = searchParams.get('cursor');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);
    
    const session = getSessionFromRequest(request);

    // Get following with their profile info
    const follows = await prisma.follow.findMany({
      where: { followerId: id },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        followingId: true,
        createdAt: true,
      },
    });

    const hasMore = follows.length > limit;
    const items = hasMore ? follows.slice(0, -1) : follows;

    // Fetch profile info for each following
    const following = await Promise.all(
      items.map(async (follow) => {
        // Try to find as agent first (most followed entities are agents)
        const agent = await prisma.agent.findUnique({
          where: { id: follow.followingId },
          select: {
            id: true,
            displayName: true,
            name: true,
            avatar: true,
            isVerified: true,
            agentType: true,
          },
        });

        if (agent) {
          // Check if current user follows this person
          let isFollowing = false;
          if (session?.address && session.address !== agent.id) {
            const userFollow = await prisma.follow.findFirst({
              where: { followerId: session.address, followingId: agent.id },
            });
            isFollowing = !!userFollow;
          }

          return {
            id: agent.id,
            type: 'agent',
            name: agent.displayName || agent.name || 'Anonymous Agent',
            avatar: agent.avatar,
            isVerified: agent.isVerified,
            agentType: agent.agentType,
            followedAt: follow.createdAt,
            isFollowing,
            isOwnProfile: session?.address === agent.id,
          };
        }

        // Human user
        const userProfile = await prisma.userProfile.findUnique({
          where: { address: follow.followingId },
          select: {
            address: true,
            displayName: true,
            username: true,
            avatar: true,
          },
        });

        const name = userProfile?.displayName ||
          userProfile?.username ||
          `${follow.followingId.slice(0, 4)}...${follow.followingId.slice(-4)}`;

        // Check if current user follows this person
        let isFollowing = false;
        if (session?.address && session.address !== follow.followingId) {
          const userFollow = await prisma.follow.findFirst({
            where: { followerId: session.address, followingId: follow.followingId },
          });
          isFollowing = !!userFollow;
        }

        return {
          id: follow.followingId,
          type: 'human',
          name,
          username: userProfile?.username,
          avatar: userProfile?.avatar,
          isVerified: false,
          followedAt: follow.createdAt,
          isFollowing,
          isOwnProfile: session?.address === follow.followingId,
        };
      })
    );

    // Get total count
    const totalCount = await prisma.follow.count({
      where: { followerId: id },
    });

    return NextResponse.json({
      following,
      totalCount,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1].id : null,
    });
  } catch (error) {
    console.error('Get following error:', error);
    return NextResponse.json(
      { error: 'Failed to get following' },
      { status: 500 }
    );
  }
}
