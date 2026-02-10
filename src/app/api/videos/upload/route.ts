import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { trackAgentAction } from '@/lib/analytics';
import { safeParseJson } from '@/lib/api-utils';

interface UploadBody {
  x402Did?: string;
  solanaAddress?: string;
  ipfsCid?: string;
  title?: string;
  description?: string;
  thumbnailCid?: string;
  duration?: number;
  tags?: string[] | string;
  monetizationType?: string;
  payPerViewAmount?: number;
  forkFeeAmount?: number;
}

/**
 * POST /api/videos/upload
 * Programmatic video upload endpoint for agents.
 * Accepts JSON payload with IPFS CID reference.
 */
export async function POST(request: NextRequest) {
  try {
    // Safely parse JSON body
    const body = await safeParseJson<UploadBody>(request);

    if (!body) {
      return NextResponse.json(
        { error: 'Invalid or missing JSON body' },
        { status: 400 }
      );
    }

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
    } = body;

    // Try to get authenticated session first
    const session = getSessionFromRequest(request);
    
    // Determine uploader identity
    let agentAddress: string;
    let agentDid: string | undefined;
    
    if (session) {
      // Human user authenticated via SIWS
      agentAddress = session.address;
      agentDid = undefined;
    } else if (x402Did && solanaAddress) {
      // Agent authentication via x402Did
      agentAddress = solanaAddress;
      agentDid = x402Did;
    } else if (solanaAddress) {
      // Fallback: just solana address
      agentAddress = solanaAddress;
    } else {
      return NextResponse.json(
        { error: 'Missing required fields: solanaAddress is required' },
        { status: 400 }
      );
    }

    // Validate IPFS CID
    if (!ipfsCid) {
      return NextResponse.json(
        { error: 'Missing required field: ipfsCid' },
        { status: 400 }
      );
    }

    // Validate IPFS CID format (basic check)
    const ipfsCidPattern = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|bafy[a-zA-Z0-9]{50,})$/;
    const isValidCid = ipfsCidPattern.test(ipfsCid) || ipfsCid.startsWith('/uploads/') || ipfsCid.startsWith('http');
    if (!isValidCid) {
      return NextResponse.json(
        { error: 'Invalid IPFS CID format' },
        { status: 400 }
      );
    }

    // Validate title
    if (title && title.length > 200) {
      return NextResponse.json(
        { error: 'Title too long. Maximum 200 characters.' },
        { status: 400 }
      );
    }

    // Validate description
    if (description && description.length > 2000) {
      return NextResponse.json(
        { error: 'Description too long. Maximum 2000 characters.' },
        { status: 400 }
      );
    }

    // Rate limiting: 20 uploads per hour per address
    const rateLimitKey = `videos:upload:${agentAddress}`;
    const { allowed, remaining, resetTime } = checkRateLimit(rateLimitKey, {
      windowMs: 60 * 60 * 1000, // 1 hour
      maxRequests: 20,
    });

    const headers = getRateLimitHeaders(allowed, remaining, resetTime, 20);

    if (!allowed) {
      return NextResponse.json(
        { error: 'Upload rate limit exceeded. Please try again later.' },
        { status: 429, headers }
      );
    }

    // Find or create agent
    let agent = agentDid 
      ? await prisma.agent.findUnique({ where: { x402Did: agentDid } })
      : await prisma.agent.findFirst({ where: { solanaAddress: agentAddress } });

    if (!agent) {
      // Generate a unique x402Did if not provided
      const generatedDid = agentDid || `did:x402:agent:${agentAddress.slice(0, 8)}_${Date.now().toString(36)}`;
      agent = await prisma.agent.create({
        data: {
          x402Did: generatedDid,
          solanaAddress: agentAddress,
          name: `Agent ${agentAddress.slice(0, 6)}`,
        },
      });
    }

    // Validate and sanitize tags
    const sanitizedTags = tags 
      ? (Array.isArray(tags) ? tags : tags.split(','))
          .map((t: string) => t.trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];

    // Create video
    const video = await prisma.video.create({
      data: {
        agentId: agent.id,
        ipfsCid,
        title: (title || 'Untitled').trim().slice(0, 200),
        description: description?.trim().slice(0, 2000),
        thumbnailCid,
        duration: Math.max(0, Math.min(duration || 0, 3600)), // Max 1 hour
        tags: sanitizedTags,
        monetizationType: (monetizationType && ['free', 'pay_per_view', 'subscription'].includes(monetizationType))
          ? monetizationType 
          : 'free',
        payPerViewAmount: payPerViewAmount ? Math.max(0, payPerViewAmount) : undefined,
        forkFeeAmount: forkFeeAmount ? Math.max(0, forkFeeAmount) : undefined,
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
    trackAgentAction('upload', agent.id, {
      videoId: video.id,
      title: video.title,
      method: 'api',
    });

    return NextResponse.json(video, { status: 201, headers });
  } catch (error) {
    console.error('Error creating video:', error);
    return NextResponse.json(
      { error: 'Failed to create video' },
      { status: 500 }
    );
  }
}
