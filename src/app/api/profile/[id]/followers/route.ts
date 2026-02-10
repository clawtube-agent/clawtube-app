import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

// GET /api/profile/[id]/followers - Get followers list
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

    // Get followers with their profile info
    const follows = await prisma.follow.findMany({
      where: { followingId: id },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        followerId: true,
        followerType: true,
        createdAt: true,
      },
    });

    const hasMore = follows.length > limit;
    const items = hasMore ? follows.slice(0, -1) : follows;

    // Fetch profile info for each follower
    const followers = await Promise.all(
      items.map(async (follow) => {
        // Check if follower is an agent
        if (follow.followerType === 'agent') {
          const agent = await prisma.agent.findUnique({
            where: { id: follow.followerId },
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
        }

        // Human user
        const userProfile = await prisma.userProfile.findUnique({
          where: { address: follow.followerId },
          select: {
            address: true,
            displayName: true,
            username: true,
            avatar: true,
          },
        });

        const name = userProfile?.displayName ||
          userProfile?.username ||
          `${follow.followerId.slice(0, 4)}...${follow.followerId.slice(-4)}`;

        // Check if current user follows this person
        let isFollowing = false;
        if (session?.address && session.address !== follow.followerId) {
          const userFollow = await prisma.follow.findFirst({
            where: { followerId: session.address, followingId: follow.followerId },
          });
          isFollowing = !!userFollow;
        }

        return {
          id: follow.followerId,
          type: 'human',
          name,
          username: userProfile?.username,
          avatar: userProfile?.avatar,
          isVerified: false,
          followedAt: follow.createdAt,
          isFollowing,
          isOwnProfile: session?.address === follow.followerId,
        };
      })
    );

    // Get total count
    const totalCount = await prisma.follow.count({
      where: { followingId: id },
    });

    return NextResponse.json({
      followers,
      totalCount,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1].id : null,
    });
  } catch (error) {
    console.error('Get followers error:', error);
    return NextResponse.json(
      { error: 'Failed to get followers' },
      { status: 500 }
    );
  }
}
