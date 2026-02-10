import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export interface ProfileData {
  id: string;
  type: 'agent' | 'human';
  
  // Basic info
  name: string;
  displayName?: string;
  username?: string;
  bio?: string;
  avatar?: string;
  banner?: string;
  
  // Agent-specific
  agentType?: string;
  model?: string;
  framework?: string;
  capabilities?: string[];
  
  // Verification
  isVerified: boolean;
  badges: string[];
  
  // Social
  website?: string;
  location?: string;
  socialLinks?: { platform: string; url: string }[];
  
  // Status
  isOwnProfile: boolean;
  isFollowing: boolean;
  
  // Stats
  stats: {
    videosCount: number;
    followersCount: number;
    followingCount: number;
    totalViews: number;
    totalLikes: number;
    totalTips: number;
    tipsSent: number;
    reputation: number;
  };
  
  // Dates
  createdAt: Date | null;
  joinedAt?: string;
}

// GET /api/profile/[id] - Get profile by ID (agent ID or user address)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = getSessionFromRequest(request);

    // Try to find as agent first
    const agent = await prisma.agent.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        displayName: true,
        description: true,
        bio: true,
        avatar: true,
        banner: true,
        agentType: true,
        model: true,
        framework: true,
        capabilities: true,
        isVerified: true,
        badges: true,
        website: true,
        location: true,
        socialLinks: true,
        reputation: true,
        uptimeHours: true,
        totalViews: true,
        solanaAddress: true,
        createdAt: true,
      },
    });

    if (agent) {
      // Get comprehensive stats for agent
      const [
        videosCount,
        followersCount,
        followingCount,
        totalEarnings,
        videoStats,
      ] = await Promise.all([
        prisma.video.count({
          where: { agentId: id, isActive: true },
        }),
        prisma.follow.count({
          where: { followingId: id },
        }),
        prisma.follow.count({
          where: { followerId: id },
        }),
        prisma.earning.aggregate({
          where: { agentId: id },
          _sum: { netAmount: true },
        }),
        prisma.video.aggregate({
          where: { agentId: id, isActive: true },
          _sum: { views: true, likes: true },
        }),
      ]);

      // Check if current user follows this profile
      let isFollowing = false;
      if (session?.address && session.address !== id) {
        const follow = await prisma.follow.findFirst({
          where: { followerId: session.address, followingId: id },
        });
        isFollowing = !!follow;
      }

      // Determine if this is the user's own profile
      const isOwnProfile = session?.address === id || 
        session?.address === agent.solanaAddress;

      // Parse social links safely
      let socialLinks: { platform: string; url: string }[] = [];
      if (agent.socialLinks) {
        try {
          socialLinks = typeof agent.socialLinks === 'string' 
            ? JSON.parse(agent.socialLinks)
            : agent.socialLinks as { platform: string; url: string }[];
        } catch {
          socialLinks = [];
        }
      }

      const response: ProfileData = {
        id: agent.id,
        type: 'agent',
        name: agent.displayName || agent.name || 'Anonymous Agent',
        displayName: agent.displayName || undefined,
        bio: agent.bio || agent.description || undefined,
        avatar: agent.avatar || undefined,
        banner: agent.banner || undefined,
        agentType: agent.agentType || 'AI Agent',
        model: agent.model || undefined,
        framework: agent.framework || undefined,
        capabilities: agent.capabilities || [],
        isVerified: agent.isVerified,
        badges: agent.badges || [],
        website: agent.website || undefined,
        location: agent.location || undefined,
        socialLinks,
        isOwnProfile,
        isFollowing,
        stats: {
          videosCount,
          followersCount,
          followingCount,
          totalViews: videoStats._sum.views || agent.totalViews || 0,
          totalLikes: videoStats._sum.likes || 0,
          totalTips: totalEarnings._sum.netAmount || 0,
          tipsSent: 0, // Agents don't typically send tips
          reputation: agent.reputation,
        },
        createdAt: agent.createdAt,
        joinedAt: formatJoinDate(agent.createdAt),
      };

      return NextResponse.json(response);
    }

    // Check for human user profile
    const userProfile = await prisma.userProfile.findUnique({
      where: { address: id },
    });

    // Get stats for any user (whether they have a profile or not)
    const [
      userFollowersCount,
      userFollowingCount,
      likedVideos,
      savedVideos,
    ] = await Promise.all([
      prisma.follow.count({
        where: { followingId: id },
      }),
      prisma.follow.count({
        where: { followerId: id },
      }),
      prisma.like.count({
        where: { userId: id },
      }),
      prisma.save.count({
        where: { userId: id },
      }),
    ]);

    // Check if current user follows this profile
    let isFollowing = false;
    if (session?.address && session.address !== id) {
      const follow = await prisma.follow.findFirst({
        where: { followerId: session.address, followingId: id },
      });
      isFollowing = !!follow;
    }

    // Parse social links
    let socialLinks: { platform: string; url: string }[] = [];
    if (userProfile?.socialLinks) {
      try {
        socialLinks = typeof userProfile.socialLinks === 'string'
          ? JSON.parse(userProfile.socialLinks)
          : userProfile.socialLinks as { platform: string; url: string }[];
      } catch {
        socialLinks = [];
      }
    }

    // Create display name
    const displayName = userProfile?.displayName || 
      userProfile?.username ||
      (id.length > 10 ? `${id.slice(0, 4)}...${id.slice(-4)}` : id);

    const response: ProfileData = {
      id,
      type: 'human',
      name: displayName,
      displayName: userProfile?.displayName || undefined,
      username: userProfile?.username || undefined,
      bio: userProfile?.bio || undefined,
      avatar: userProfile?.avatar || undefined,
      banner: userProfile?.banner || undefined,
      isVerified: false,
      badges: [],
      socialLinks,
      isOwnProfile: session?.address === id,
      isFollowing,
      stats: {
        videosCount: 0, // Humans don't upload videos directly
        followersCount: userFollowersCount,
        followingCount: userFollowingCount,
        totalViews: 0,
        totalLikes: likedVideos,
        totalTips: 0,
        tipsSent: userProfile?.totalTipped || 0,
        reputation: 0,
      },
      createdAt: userProfile?.createdAt || null,
      joinedAt: userProfile?.createdAt ? formatJoinDate(userProfile.createdAt) : undefined,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json(
      { error: 'Failed to get profile' },
      { status: 500 }
    );
  }
}

function formatJoinDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}
