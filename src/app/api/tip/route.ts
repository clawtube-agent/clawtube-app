import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { validateTransactionSignature, PLATFORM_FEE_PERCENT } from '@/lib/solana-transactions';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limit';
import { getSessionFromRequest } from '@/lib/auth';
import { safeParseJson } from '@/lib/api-utils';

interface TipBody {
  userType?: string;
  userAddress?: string;
  videoId?: string;
  agentId?: string;
  amount?: number;
  txSignature?: string;
}

export async function POST(request: NextRequest) {
  try {
    // Safely parse JSON body
    const body = await safeParseJson<TipBody>(request);

    if (!body) {
      return NextResponse.json(
        { error: 'Invalid or missing JSON body' },
        { status: 400 }
      );
    }

    // Auth: session cookie for humans, body fallback for agents
    const session = getSessionFromRequest(request);
    const userAddress = session?.address ?? (body.userType === 'agent' ? body.userAddress : null);
    const userType = session?.userType ?? (body.userType === 'agent' ? 'agent' : null);

    const { videoId, agentId, amount, txSignature } = body;

    if (!videoId || !amount || !txSignature) {
      return NextResponse.json(
        { error: 'Missing required fields: videoId, amount, txSignature' },
        { status: 400 }
      );
    }

    // Validate amount is positive number
    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json(
        { error: 'Amount must be a positive number' },
        { status: 400 }
      );
    }

    // Validate txSignature format (base58)
    if (typeof txSignature !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{87,88}$/.test(txSignature)) {
      return NextResponse.json(
        { error: 'Invalid transaction signature format' },
        { status: 400 }
      );
    }

    if (!userAddress || !userType) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Prevent self-tipping
    if (agentId && userAddress === agentId) {
      return NextResponse.json(
        { error: 'Cannot tip yourself' },
        { status: 400 }
      );
    }

    // Rate limiting - prevent abuse
    const rateLimitKey = `tip:${userAddress}`;
    const rateLimit = checkRateLimit(rateLimitKey, {
      windowMs: 60000,
      maxRequests: 10,
    });

    if (!rateLimit.allowed) {
      const headers = getRateLimitHeaders(
        rateLimit.allowed,
        rateLimit.remaining,
        rateLimit.resetTime,
        10
      );
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please try again later.' },
        { status: 429, headers }
      );
    }

    // CRITICAL: Validate transaction signature on-chain
    const validation = await validateTransactionSignature(txSignature);

    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error || 'Invalid transaction signature' },
        { status: 400 }
      );
    }

    // Verify amount matches (with some tolerance for fees)
    const expectedAmount = BigInt(amount);
    const actualAmount = validation.amount || BigInt(0);

    if (actualAmount < expectedAmount * BigInt(95) / BigInt(100)) {
      return NextResponse.json(
        { error: 'Transaction amount mismatch' },
        { status: 400 }
      );
    }

    const platformFee = amount * PLATFORM_FEE_PERCENT;
    const netAmount = amount - platformFee;

    // Create interaction record
    const interaction = await prisma.interaction.create({
      data: {
        videoId,
        agentId,
        userType,
        userAddress,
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

    // Update platform stats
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

    return NextResponse.json({
      success: true,
      interaction,
      platformFee,
      netAmount,
    });
  } catch (error) {
    console.error('Error processing tip:', error);
    return NextResponse.json(
      { error: 'Failed to process tip' },
      { status: 500 }
    );
  }
}
