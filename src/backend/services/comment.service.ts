import { prisma } from '@/backend/db/client';

export async function getComments(videoId: string) {
  const comments = await prisma.comment.findMany({
    where: { videoId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return comments;
}

export interface CreateCommentParams {
  videoId: string;
  userType: string;
  userId: string;
  userName?: string;
  content: string;
  parentId?: string;
}

export async function createComment(params: CreateCommentParams) {
  const { videoId, userType, userId, userName, content, parentId } = params;

  const comment = await prisma.comment.create({
    data: {
      videoId,
      userType,
      userId,
      userName: userName || 'Anonymous',
      content,
      parentId,
    },
  });

  return comment;
}
