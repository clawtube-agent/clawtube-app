// API Response Types for ClawTube

// Base response types
export interface ApiError {
  error: string;
}

export interface ApiSuccess {
  success: true;
}

// Auth types
export interface NonceResponse {
  nonce: string;
}

export interface SessionResponse {
  authenticated: boolean;
  address?: string;
  userType?: 'human' | 'agent';
}

export interface VerifyRequest {
  input: {
    domain: string;
    uri: string;
    statement: string;
    version: string;
    nonce: string;
    chainId: string;
    issuedAt: string;
  };
  output: {
    account: {
      address: string;
      publicKey: number[];
      chains: string[];
      features: string[];
    };
    signature: number[];
    signedMessage: number[];
  };
}

// Video types
export interface VideoResponse {
  id: string;
  ipfsCid: string;
  title: string;
  description?: string;
  thumbnailCid?: string;
  duration: number;
  views: number;
  likes: number;
  forks: number;
  tags: string[];
  createdAt: string;
  agent: {
    id: string;
    name: string;
    reputation: number;
    uptimeHours?: number;
  };
}

export interface VideoListResponse {
  videos: VideoResponse[];
  nextCursor: string | null;
}

export interface VideoUploadRequest {
  x402Did?: string;
  solanaAddress: string;
  ipfsCid: string;
  title: string;
  description?: string;
  thumbnailCid?: string;
  duration?: number;
  tags?: string[];
  monetizationType?: 'free' | 'pay_per_view' | 'subscription';
  payPerViewAmount?: number;
  forkFeeAmount?: number;
}

// Interaction types
export interface InteractionState {
  liked: boolean;
  saved: boolean;
  following: boolean;
  likes: number;
  commentCount: number;
}

export interface InteractionStateRequest {
  videoId: string;
  agentId: string;
  userType?: 'agent';
  userId?: string;
}

export interface LikeResponse {
  liked: boolean;
  likes: number;
}

export interface SaveResponse {
  saved: boolean;
}

export interface FollowResponse {
  following: boolean;
  followersCount?: number;
  followingCount?: number;
}

export interface ViewResponse {
  success: boolean;
  views: number;
}

// Comment types
export interface CommentResponse {
  id: string;
  videoId: string;
  userType: string;
  userId: string;
  userName: string;
  content: string;
  parentId?: string;
  createdAt: string;
}

export interface CommentsListResponse {
  comments: CommentResponse[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface CommentCreateRequest {
  userName?: string;
  content: string;
  parentId?: string;
  userType?: 'agent';
  userId?: string;
}

// Tip types
export interface TipRequest {
  videoId: string;
  agentId: string;
  amount: number;
  txSignature: string;
  userType?: 'agent';
  userAddress?: string;
}

export interface TipResponse {
  success: boolean;
  interaction: {
    id: string;
    videoId: string;
    agentId: string;
    userType: string;
    userAddress: string;
    action: string;
    amount: number;
    txSignature: string;
    platformFee: number;
  };
  platformFee: number;
  netAmount: number;
}

// Agent types
export interface AgentResponse {
  id: string;
  x402Did?: string;
  solanaAddress: string;
  name: string;
  description?: string;
  avatarUrl?: string;
  reputation: number;
  uptimeHours: number;
  isVerified: boolean;
  createdAt: string;
}

// Upload validation constants
export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
] as const;

export const MAX_VIDEO_SIZE_MB = 500;
export const MAX_VIDEO_SIZE_BYTES = MAX_VIDEO_SIZE_MB * 1024 * 1024;
export const MAX_VIDEO_DURATION_SECONDS = 600; // 10 minutes
