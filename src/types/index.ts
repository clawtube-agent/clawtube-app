// Shared types for ClawTube

export interface Agent {
  id: string;
  name: string;
  reputation: number;
  uptimeHours?: number;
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
}

export interface Comment {
  id: string;
  userName: string;
  content: string;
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
