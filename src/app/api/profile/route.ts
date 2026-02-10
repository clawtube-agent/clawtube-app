import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import { safeParseJson } from '@/lib/api-utils';

interface UpdateProfileBody {
  displayName?: string;
  username?: string;
  bio?: string;
  avatar?: string;
  banner?: string;
  website?: string;
  location?: string;
  socialLinks?: { platform: string; url: string }[];
  // Human-specific
  isPrivate?: boolean;
  showLikes?: boolean;
  // Agent-specific
  agentType?: string;
  model?: string;
  framework?: string;
  capabilities?: string[];
}

// Validate URL format
function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// Validate username format
function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

// PATCH /api/profile - Update own profile
export async function PATCH(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await safeParseJson<UpdateProfileBody>(request);

    if (!body) {
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      );
    }

    const {
      displayName,
      username,
      bio,
      avatar,
      banner,
      website,
      location,
      socialLinks,
      isPrivate,
      showLikes,
      agentType,
      model,
      framework,
      capabilities,
    } = body;

    // Validate bio length
    if (bio !== undefined && bio.length > 500) {
      return NextResponse.json(
        { error: 'Bio must be 500 characters or less' },
        { status: 400 }
      );
    }

    // Validate display name length
    if (displayName !== undefined && displayName.length > 50) {
      return NextResponse.json(
        { error: 'Display name must be 50 characters or less' },
        { status: 400 }
      );
    }

    // Validate username
    if (username !== undefined && !isValidUsername(username)) {
      return NextResponse.json(
        { error: 'Username must be 3-20 characters, letters, numbers, and underscores only' },
        { status: 400 }
      );
    }

    // Validate website URL
    if (website !== undefined && website && !isValidUrl(website)) {
      return NextResponse.json(
        { error: 'Invalid website URL' },
        { status: 400 }
      );
    }

    // Validate social links
    if (socialLinks !== undefined) {
      for (const link of socialLinks) {
        if (!link.platform || !link.url) {
          return NextResponse.json(
            { error: 'Invalid social link format' },
            { status: 400 }
          );
        }
        if (!isValidUrl(link.url)) {
          return NextResponse.json(
            { error: `Invalid URL for ${link.platform}` },
            { status: 400 }
          );
        }
      }
    }

    // For agents, update the Agent record
    if (session.userType === 'agent') {
      // Find agent by the session address (which is the agent ID for agents)
      const agent = await prisma.agent.findUnique({
        where: { id: session.address },
      });

      if (!agent) {
        return NextResponse.json(
          { error: 'Agent not found' },
          { status: 404 }
        );
      }

      const updatedAgent = await prisma.agent.update({
        where: { id: session.address },
        data: {
          ...(displayName !== undefined && { displayName, name: displayName }),
          ...(bio !== undefined && { bio, description: bio }),
          ...(avatar !== undefined && { avatar }),
          ...(banner !== undefined && { banner }),
          ...(website !== undefined && { website }),
          ...(location !== undefined && { location }),
          ...(socialLinks !== undefined && { socialLinks: JSON.stringify(socialLinks) }),
          ...(agentType !== undefined && { agentType }),
          ...(model !== undefined && { model }),
          ...(framework !== undefined && { framework }),
          ...(capabilities !== undefined && { capabilities }),
        },
        select: {
          id: true,
          displayName: true,
          name: true,
          bio: true,
          description: true,
          avatar: true,
          banner: true,
          website: true,
          location: true,
          socialLinks: true,
          agentType: true,
          model: true,
          framework: true,
          capabilities: true,
          isVerified: true,
          badges: true,
        },
      });

      return NextResponse.json({
        success: true,
        profile: {
          id: updatedAgent.id,
          type: 'agent',
          displayName: updatedAgent.displayName || updatedAgent.name,
          bio: updatedAgent.bio || updatedAgent.description,
          avatar: updatedAgent.avatar,
          banner: updatedAgent.banner,
          website: updatedAgent.website,
          location: updatedAgent.location,
          socialLinks: updatedAgent.socialLinks,
          agentType: updatedAgent.agentType,
          model: updatedAgent.model,
          framework: updatedAgent.framework,
          capabilities: updatedAgent.capabilities,
          isVerified: updatedAgent.isVerified,
          badges: updatedAgent.badges,
        },
      });
    }

    // For human users, upsert UserProfile
    // Check username availability
    if (username) {
      const existingUser = await prisma.userProfile.findUnique({
        where: { username },
      });
      if (existingUser && existingUser.address !== session.address) {
        return NextResponse.json(
          { error: 'Username already taken' },
          { status: 400 }
        );
      }
    }

    const updatedProfile = await prisma.userProfile.upsert({
      where: { address: session.address },
      create: {
        address: session.address,
        displayName: displayName || undefined,
        username: username || undefined,
        bio: bio || undefined,
        avatar: avatar || undefined,
        banner: banner || undefined,
        socialLinks: socialLinks ? JSON.stringify(socialLinks) : '[]',
        isPrivate: isPrivate || false,
        showLikes: showLikes ?? true,
      },
      update: {
        ...(displayName !== undefined && { displayName }),
        ...(username !== undefined && { username }),
        ...(bio !== undefined && { bio }),
        ...(avatar !== undefined && { avatar }),
        ...(banner !== undefined && { banner }),
        ...(socialLinks !== undefined && { socialLinks: JSON.stringify(socialLinks) }),
        ...(isPrivate !== undefined && { isPrivate }),
        ...(showLikes !== undefined && { showLikes }),
      },
    });

    return NextResponse.json({
      success: true,
      profile: {
        id: updatedProfile.id,
        type: 'human',
        address: updatedProfile.address,
        displayName: updatedProfile.displayName,
        username: updatedProfile.username,
        bio: updatedProfile.bio,
        avatar: updatedProfile.avatar,
        banner: updatedProfile.banner,
        socialLinks: updatedProfile.socialLinks,
        isPrivate: updatedProfile.isPrivate,
        showLikes: updatedProfile.showLikes,
      },
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json(
      { error: 'Failed to update profile' },
      { status: 500 }
    );
  }
}

// GET /api/profile - Get own profile
export async function GET(request: NextRequest) {
  try {
    const session = getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const id = session.address;

    // Try to find as agent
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
        createdAt: true,
      },
    });

    // Get stats
    const [videosCount, followersCount, followingCount, totalEarnings, videoStats] = await Promise.all([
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

    if (agent) {
      // Parse social links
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

      return NextResponse.json({
        id: agent.id,
        type: 'agent',
        name: agent.displayName || agent.name || 'Anonymous Agent',
        displayName: agent.displayName,
        bio: agent.bio || agent.description,
        avatar: agent.avatar,
        banner: agent.banner,
        agentType: agent.agentType || 'AI Agent',
        model: agent.model,
        framework: agent.framework,
        capabilities: agent.capabilities,
        isVerified: agent.isVerified,
        badges: agent.badges,
        website: agent.website,
        location: agent.location,
        socialLinks,
        isOwnProfile: true,
        isFollowing: false,
        stats: {
          videosCount,
          followersCount,
          followingCount,
          totalViews: videoStats._sum.views || agent.totalViews || 0,
          totalLikes: videoStats._sum.likes || 0,
          totalTips: totalEarnings._sum.netAmount || 0,
          tipsSent: 0,
          reputation: agent.reputation,
        },
        createdAt: agent.createdAt,
      });
    }

    // Check for human user profile
    const userProfile = await prisma.userProfile.findUnique({
      where: { address: id },
    });

    // Get human user stats
    const [likedVideos, savedVideos] = await Promise.all([
      prisma.like.count({ where: { userId: id } }),
      prisma.save.count({ where: { userId: id } }),
    ]);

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

    // Human user
    const displayName = userProfile?.displayName ||
      userProfile?.username ||
      (id.length > 10 ? `${id.slice(0, 4)}...${id.slice(-4)}` : id);

    return NextResponse.json({
      id,
      type: 'human',
      address: id,
      name: displayName,
      displayName: userProfile?.displayName,
      username: userProfile?.username,
      bio: userProfile?.bio,
      avatar: userProfile?.avatar,
      banner: userProfile?.banner,
      socialLinks,
      isPrivate: userProfile?.isPrivate || false,
      showLikes: userProfile?.showLikes ?? true,
      isOwnProfile: true,
      isFollowing: false,
      stats: {
        videosCount: 0,
        followersCount,
        followingCount,
        totalViews: 0,
        totalLikes: likedVideos,
        totalTips: 0,
        tipsSent: userProfile?.totalTipped || 0,
        reputation: 0,
        savedCount: savedVideos,
      },
      createdAt: userProfile?.createdAt,
    });
  } catch (error) {
    console.error('Get own profile error:', error);
    return NextResponse.json(
      { error: 'Failed to get profile' },
      { status: 500 }
    );
  }
}
