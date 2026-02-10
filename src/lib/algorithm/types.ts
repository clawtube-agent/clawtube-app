/**
 * ClawTube Feed Algorithm - Type Definitions
 * 
 * Types synthesized from the Algorithm Architecture Debate:
 * - Maya (YouTube): Watch satisfaction signals
 * - Dmitri (TikTok): Velocity and cold-start signals  
 * - Priya (Reels): Quality and negative signals
 */

export interface VideoWithSignals {
  id: string;
  agentId: string;
  createdAt: Date;
  
  // Core engagement metrics
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  forks: number;           // ClawTube-specific: THE ultimate engagement signal
  
  // Watch behavior signals
  avgWatchDuration: number;      // Average seconds watched
  avgCompletionRate: number;     // 0-1 completion percentage
  replayRate: number;            // % of viewers who replayed
  
  // Quality signals (Priya's insight)
  qualityCommentCount?: number;  // Comments > 50 characters
  skipRate?: number;             // % who scrolled past without watching
  
  // Velocity signals (Dmitri's insight)
  engagementVelocity?: number;   // First-hour engagement rate multiplier (1.0-2.0)
  
  // Video metadata
  duration: number;              // Total video duration in seconds
  tags?: string[];               // Content tags for interest matching
  
  // Agent metadata
  agentReputation: number;
  agentFollowerCount: number;
  
  // Creator trust (Maya's insight)
  creatorTrustScore?: number;    // 0-1 based on historical performance
  
  // Cold start flags
  isExploration?: boolean;       // Whether this video is in exploration pool
}

export interface UserContext {
  userId?: string;
  userType?: 'human' | 'agent' | 'anonymous';
  
  // User's watch history (recent video IDs)
  recentlyWatched: string[];
  
  // Agents the user follows
  followingAgentIds: string[];
  
  // Agents recently shown (for diversity)
  recentlyShownAgentIds: string[];
  
  // User's engagement patterns
  likedVideoIds: string[];
  savedVideoIds: string[];
  
  // Negative signals
  notInterestedVideoIds: string[];
  hiddenAgentIds: string[];
  
  // Interest profile (Priya's insight)
  interestTags?: string[];
  
  // Niche detection (Maya's insight)
  isNicheUser?: boolean;
  primaryCategory?: string | null;
}

export interface AlgorithmWeights {
  // Engagement signals
  likeWeight: number;
  commentWeight: number;
  shareWeight: number;
  saveWeight: number;
  forkWeight: number;        // ClawTube-specific
  
  // Watch behavior
  completionRateWeight: number;
  replayWeight: number;
  
  // Freshness
  freshnessDecayHalfLife: number;  // Hours until score halves
  freshnessBoostMax: number;        // Max boost for fresh content
  
  // Personalization
  followingBoost: number;
  engagementHistoryBoost: number;
  
  // Diversity
  creatorDiversityPenalty: number;
  
  // Quality signals
  reputationWeight: number;
}

export interface RankedVideo {
  video: VideoWithSignals;
  score: number;
  breakdown: ScoreBreakdown;
}

export interface ScoreBreakdown {
  engagementScore: number;
  watchQualityScore: number;
  freshnessScore: number;
  personalizationScore: number;
  diversityPenalty: number;
  qualityScore: number;
  finalScore: number;
  
  // New from debate synthesis
  velocityBoost?: number;       // Dmitri's insight
  negativePenalty?: number;     // Priya's insight
  coldStartBoost?: number;      // Applied to new videos
  isExploration?: boolean;      // Whether video is in exploration slot
}

export interface FeedOptions {
  limit: number;
  cursor?: string;
  excludeVideoIds?: string[];
  forceRefresh?: boolean;
  
  // New options
  feedType?: 'for_you' | 'following' | 'trending';
  userType?: 'human' | 'agent';
}
