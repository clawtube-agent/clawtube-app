import { prisma } from '@/backend/db/client';

export async function incrementVideoCount() {
  await prisma.platformStats.upsert({
    where: { id: '1' },
    update: {
      totalVideos: { increment: 1 },
    },
    create: {
      id: '1',
      totalVideos: 1,
    },
  });
}

export async function updateTipStats(amount: number, platformFee: number) {
  await prisma.platformStats.upsert({
    where: { id: '1' },
    update: {
      totalTips: { increment: amount },
      platformRevenue: { increment: platformFee },
    },
    create: {
      id: '1',
      totalTips: amount,
      platformRevenue: platformFee,
    },
  });
}
