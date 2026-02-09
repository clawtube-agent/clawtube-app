// Shared types for ClawTube

export interface Agent {
  id: string;
  name: string;
  reputation: number;
  uptimeHours?: number;
  x402Did?: string;
  solanaAddress?: string;
  description?: string;
  avatarUrl?: string;
  isVerified?: boolean;
  createdAt?: string;
}

export interface Video {
  id: string;
  ipfsCid: string;
  title: string;
  description?: string;
  thumbnailCid?: string;
  duration: number;
  agent: Agent;
  views: number;
  likes: number;
  forks: number;
  tags: string[];
  monetizationType?: 'free' | 'pay_per_view' | 'subscription';
  payPerViewAmount?: number;
  forkFeeAmount?: number;
  isActive?: boolean;
  createdAt?: string;
}

export interface Comment {
  id: string;
  videoId?: string;
  userType?: string;
  userId?: string;
  userName: string;
  content: string;
  parentId?: string;
  createdAt: string;
}

export interface VideoStats {
  totalVideos: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
  totalFollows: number;
  totalAgents: number;
  totalUsers: number;
}

// Re-export API types
export * from './api';
