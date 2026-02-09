import { prisma } from '@/backend/db/client';
import { PLATFORM_FEE_PERCENT } from '@/backend/constants';

export interface ToggleLikeParams {
  videoId: string;
  userType: string;
  userId: string;
}

export async function toggleLike({ videoId, userType, userId }: ToggleLikeParams) {
  const existingLike = await prisma.like.findUnique({
    where: {
      videoId_userType_userId: {
        videoId,
        userType,
        userId,
      },
    },
  });

  if (existingLike) {
    // Unlike
    await prisma.$transaction([
      prisma.like.delete({
        where: { id: existingLike.id },
      }),
      prisma.video.update({
        where: { id: videoId },
        data: { likes: { decrement: 1 } },
      }),
    ]);

    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: { likes: true },
    });

    return { liked: false, likes: video?.likes || 0 };
  } else {
    // Like
    await prisma.$transaction([
      prisma.like.create({
        data: {
          videoId,
          userType,
          userId,
        },
      }),
      prisma.video.update({
        where: { id: videoId },
        data: { likes: { increment: 1 } },
      }),
    ]);

    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: { likes: true },
    });

    return { liked: true, likes: video?.likes || 0 };
  }
}

export async function getLikeStatus(videoId: string, userType: string, userId: string) {
  const like = await prisma.like.findUnique({
    where: {
      videoId_userType_userId: {
        videoId,
        userType,
        userId,
      },
    },
  });

  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: { likes: true },
  });

  return {
    liked: !!like,
    likes: video?.likes || 0,
  };
}

export interface ToggleSaveParams {
  videoId: string;
  userType: string;
  userId: string;
}

export async function toggleSave({ videoId, userType, userId }: ToggleSaveParams) {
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
    await prisma.save.delete({
      where: { id: existingSave.id },
    });
    return { saved: false };
  } else {
    await prisma.save.create({
      data: {
        videoId,
        userType,
        userId,
      },
    });
    return { saved: true };
  }
}

export async function getSaveStatus(videoId: string, userType: string, userId: string) {
  const save = await prisma.save.findUnique({
    where: {
      videoId_userType_userId: {
        videoId,
        userType,
        userId,
      },
    },
  });

  return { saved: !!save };
}

export interface TrackViewParams {
  videoId: string;
  userType?: string;
  userId?: string;
  ipAddress: string;
}

export async function trackView({ videoId, userType, userId, ipAddress }: TrackViewParams) {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

  const recentView = await prisma.view.findFirst({
    where: {
      videoId,
      createdAt: { gte: fiveMinutesAgo },
      OR: [
        ...(userId ? [{ userType, userId }] : []),
        { ipAddress },
      ],
    },
  });

  if (!recentView) {
    await prisma.$transaction([
      prisma.view.create({
        data: {
          videoId,
          userType,
          userId,
          ipAddress,
        },
      }),
      prisma.video.update({
        where: { id: videoId },
        data: { views: { increment: 1 } },
      }),
    ]);
  }

  const video = await prisma.video.findUnique({
    where: { id: videoId },
    select: { views: true },
  });

  return { views: video?.views || 0 };
}

export interface ProcessTipParams {
  videoId: string;
  agentId?: string;
  userType?: string;
  userAddress?: string;
  amount: number;
  txSignature: string;
}

export async function processTip(params: ProcessTipParams) {
  const { videoId, agentId, userType, userAddress, amount, txSignature } = params;

  const platformFee = amount * PLATFORM_FEE_PERCENT;
  const netAmount = amount - platformFee;

  // Create interaction record
  const interaction = await prisma.interaction.create({
    data: {
      videoId,
      agentId,
      userType: userType || 'human',
      userAddress: userAddress || '',
      action: 'tip',
      amount,
      txSignature,
      platformFee,
    },
  });

  // Create earning record for agent
  if (agentId) {
    await prisma.earning.create({
      data: {
        agentId,
        type: 'tip',
        amount,
        fee: platformFee,
        netAmount,
        txSignature,
      },
    });

    // Update agent reputation
    await prisma.agent.update({
      where: { id: agentId },
      data: {
        reputation: { increment: Math.floor(amount * 10) },
      },
    });
  }

  // Update video likes (count tips as likes for simplicity)
  await prisma.video.update({
    where: { id: videoId },
    data: {
      likes: { increment: 1 },
    },
  });

  return { interaction, platformFee, netAmount };
}
