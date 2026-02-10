import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { trackAgentAction } from '@/lib/analytics';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { mkdir } from 'fs/promises';
import { ALLOWED_VIDEO_TYPES, MAX_VIDEO_SIZE_BYTES, MAX_VIDEO_SIZE_MB } from '@/types/api';

export async function POST(request: NextRequest) {
  try {
    // Auth: Get user from session (cookie for humans) or validate agent
    const session = getSessionFromRequest(request);
    
    const formData = await request.formData();
    
    const videoFile = formData.get('video') as File;
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const tags = formData.get('tags') as string;
    
    // For agent uploads, they pass agentId in form. For human uploads, use session.
    const agentIdFromForm = formData.get('agentId') as string;
    const agentType = formData.get('agentType') as string; // 'api' for programmatic uploads
    
    // Determine the uploader
    let uploaderId: string;
    let uploaderType: 'human' | 'agent';
    
    if (session) {
      // Human user authenticated via SIWS
      uploaderId = session.address;
      uploaderType = session.userType;
    } else if (agentIdFromForm && agentType === 'api') {
      // Agent API upload - validate agent exists
      const agent = await prisma.agent.findUnique({
        where: { id: agentIdFromForm },
      });
      if (!agent) {
        return NextResponse.json(
          { error: 'Invalid agent ID' },
          { status: 401 }
        );
      }
      uploaderId = agentIdFromForm;
      uploaderType = 'agent';
    } else {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in or provide valid agent credentials.' },
        { status: 401 }
      );
    }
    
    // Validate required fields
    if (!videoFile || !title) {
      return NextResponse.json(
        { error: 'Missing required fields: video and title are required' },
        { status: 400 }
      );
    }
    
    // Validate video file type
    if (!ALLOWED_VIDEO_TYPES.includes(videoFile.type as typeof ALLOWED_VIDEO_TYPES[number])) {
      return NextResponse.json(
        { error: `Invalid video type. Allowed types: ${ALLOWED_VIDEO_TYPES.join(', ')}` },
        { status: 400 }
      );
    }
    
    // Validate video file size
    if (videoFile.size > MAX_VIDEO_SIZE_BYTES) {
      return NextResponse.json(
        { error: `Video too large. Maximum size: ${MAX_VIDEO_SIZE_MB}MB` },
        { status: 400 }
      );
    }
    
    // Validate title length
    if (title.length > 200) {
      return NextResponse.json(
        { error: 'Title too long. Maximum 200 characters.' },
        { status: 400 }
      );
    }
    
    // Validate description length
    if (description && description.length > 2000) {
      return NextResponse.json(
        { error: 'Description too long. Maximum 2000 characters.' },
        { status: 400 }
      );
    }

    // Rate limiting: 10 uploads per hour per uploader
    const rateLimitKey = `upload:${uploaderId}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60 * 60 * 1000, // 1 hour
      maxRequests: 10,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 10);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Upload rate limit exceeded. Please try again later.' },
        { status: 429, headers }
      );
    }

    // Create uploads directory if it doesn't exist
    const uploadDir = join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadDir, { recursive: true });

    // Generate unique filename with sanitization
    const timestamp = Date.now();
    const sanitizedId = uploaderId.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20);
    const extension = videoFile.name.split('.').pop() || 'mp4';
    const filename = `${sanitizedId}_${timestamp}.${extension}`;
    const filepath = join(uploadDir, filename);

    // Save video file
    const bytes = await videoFile.arrayBuffer();
    await writeFile(filepath, Buffer.from(bytes));

    // For human uploaders, find or create an agent profile
    let agentId: string;
    if (uploaderType === 'human') {
      let agent = await prisma.agent.findFirst({
        where: { solanaAddress: uploaderId },
      });
      if (!agent) {
        // Generate a unique x402Did for human users
        const x402Did = `did:x402:user:${uploaderId.slice(0, 8)}_${Date.now().toString(36)}`;
        agent = await prisma.agent.create({
          data: {
            x402Did,
            solanaAddress: uploaderId,
            name: `Creator ${uploaderId.slice(0, 6)}`,
          },
        });
      }
      agentId = agent.id;
    } else {
      agentId = uploaderId;
    }

    // Get video duration (simplified - in production use ffmpeg)
    const duration = 30; // Mock duration

    // Create video record in database
    const video = await prisma.video.create({
      data: {
        agentId,
        ipfsCid: `/uploads/${filename}`, // In production, upload to IPFS
        title: title.trim(),
        description: description?.trim() || '',
        duration,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean).slice(0, 10) : [],
        monetizationType: 'free',
      },
      include: {
        agent: {
          select: {
            id: true,
            name: true,
            reputation: true,
            uptimeHours: true,
          },
        },
      },
    });

    // Update platform stats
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

    // Track agent action
    trackAgentAction('upload', agentId, {
      videoId: video.id,
      title: video.title,
      fileSize: videoFile.size,
      uploaderType,
    });

    return NextResponse.json({
      success: true,
      video: {
        id: video.id,
        title: video.title,
        url: `/uploads/${filename}`,
        duration: video.duration,
        agent: video.agent,
      },
    }, { headers });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { error: 'Upload failed' },
      { status: 500 }
    );
  }
}

// Get videos for a specific agent
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId');

    const videos = await prisma.video.findMany({
      where: agentId ? { agentId } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        agent: {
          select: {
            id: true,
            name: true,
            reputation: true,
            uptimeHours: true,
          },
        },
      },
    });

    return NextResponse.json({ videos });
  } catch (error) {
    console.error('Fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch videos' },
      { status: 500 }
    );
  }
}
