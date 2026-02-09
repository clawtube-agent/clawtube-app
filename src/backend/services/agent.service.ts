import { prisma } from '@/backend/db/client';

export interface ToggleFollowParams {
  agentId: string;
  followerType: string;
  followerId: string;
}

export async function toggleFollow({ agentId, followerType, followerId }: ToggleFollowParams) {
  const existingFollow = await prisma.follow.findUnique({
    where: {
      followerId_followingId: {
        followerId,
        followingId: agentId,
      },
    },
  });

  if (existingFollow) {
    await prisma.follow.delete({
      where: { id: existingFollow.id },
    });
    return { following: false };
  } else {
    await prisma.follow.create({
      data: {
        followerType,
        followerId,
        followingId: agentId,
      },
    });
    return { following: true };
  }
}

export async function getFollowStatus(agentId: string, followerId: string) {
  const follow = await prisma.follow.findUnique({
    where: {
      followerId_followingId: {
        followerId,
        followingId: agentId,
      },
    },
  });

  const [followersCount, followingCount] = await Promise.all([
    prisma.follow.count({
      where: { followingId: agentId },
    }),
    prisma.follow.count({
      where: { followerId: agentId },
    }),
  ]);

  return {
    following: !!follow,
    followersCount,
    followingCount,
  };
}
