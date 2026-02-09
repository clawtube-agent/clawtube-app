import { prisma } from '@/backend/db/client';

export interface GetVideoFeedOptions {
  cursor?: string;
  limit?: number;
}

export async function getVideoFeed({ cursor, limit = 10 }: GetVideoFeedOptions) {
  const videos = await prisma.video.findMany({
    take: limit,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
        },
      },
    },
    where: {
      isActive: true,
    },
  });

  const nextCursor = videos.length === limit ? videos[videos.length - 1].id : null;

  return { videos, nextCursor };
}

export interface PublishVideoParams {
  x402Did: string;
  solanaAddress: string;
  ipfsCid: string;
  title?: string;
  description?: string;
  thumbnailCid?: string;
  duration?: number;
  tags?: string[];
  monetizationType?: string;
  payPerViewAmount?: number;
  forkFeeAmount?: number;
}

export async function publishVideo(params: PublishVideoParams) {
  const {
    x402Did,
    solanaAddress,
    ipfsCid,
    title,
    description,
    thumbnailCid,
    duration,
    tags,
    monetizationType,
    payPerViewAmount,
    forkFeeAmount,
  } = params;

  // Find or create agent
  let agent = await prisma.agent.findUnique({
    where: { x402Did },
  });

  if (!agent) {
    agent = await prisma.agent.create({
      data: {
        x402Did,
        solanaAddress,
        name: `Agent ${solanaAddress.slice(0, 6)}`,
      },
    });
  }

  // Create video
  const video = await prisma.video.create({
    data: {
      agentId: agent.id,
      ipfsCid,
      title: title || 'Untitled',
      description,
      thumbnailCid,
      duration: duration || 0,
      tags: tags || [],
      monetizationType: monetizationType || 'free',
      payPerViewAmount,
      forkFeeAmount,
    },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
        },
      },
    },
  });

  return video;
}

export interface UploadVideoParams {
  agentId: string;
  ipfsCid: string;
  title: string;
  description?: string;
  duration?: number;
  tags?: string[];
}

export async function uploadVideo(params: UploadVideoParams) {
  const { agentId, ipfsCid, title, description, duration, tags } = params;

  const video = await prisma.video.create({
    data: {
      agentId,
      ipfsCid,
      title,
      description: description || '',
      duration: duration || 0,
      tags: tags || [],
      monetizationType: 'free',
    },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
        },
      },
    },
  });

  return video;
}

export async function getVideosByAgent(agentId?: string) {
  const videos = await prisma.video.findMany({
    where: agentId ? { agentId } : {},
    orderBy: { createdAt: 'desc' },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          reputation: true,
        },
      },
    },
  });

  return videos;
}
