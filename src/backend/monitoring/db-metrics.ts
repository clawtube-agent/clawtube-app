import { prisma } from '@/backend/db/client';

export async function getDatabaseMetrics() {
  const [
    totalUsers,
    totalAgents,
    totalVideos,
    totalViews,
    totalLikes,
    totalComments,
    totalFollows,
  ] = await Promise.all([
    prisma.interaction.groupBy({ by: ['userAddress'], where: { userType: 'human' } }).then(r => r.length),
    prisma.agent.count(),
    prisma.video.count(),
    prisma.video.aggregate({ _sum: { views: true } }).then(r => r._sum.views || 0),
    prisma.like.count(),
    prisma.comment.count(),
    prisma.follow.count(),
  ]);

  return {
    totalUsers,
    totalAgents,
    totalVideos,
    totalViews,
    totalLikes,
    totalComments,
    totalFollows,
  };
}
