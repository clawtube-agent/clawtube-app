/**
 * Algorithm Weight Configuration
 * 
 * These weights determine how different signals contribute to the final ranking.
 * Synthesized from the Algorithm Architecture Debate:
 * 
 * Maya (YouTube): Quality over clicks, clickbait penalization
 * Dmitri (TikTok): Velocity matters, cold-start fairness, shares indicate virality
 * Priya (Reels): Forks > Shares > Saves > Comments > Likes (by value/rarity)
 */

import type { AlgorithmWeights } from './types';

/**
 * Default production weights (For You feed)
 * 
 * The hierarchy of signals (from the debate):
 * - Watch Quality (40%): Completion rate, replays
 * - Engagement (30%): Forks > Shares > Saves > Comments > Likes
 * - Freshness (15%): New content gets boosted
 * - Creator Quality (5%): Trust score, reputation
 * - Velocity + Personalization applied as multipliers
 */
export const DEFAULT_WEIGHTS: AlgorithmWeights = {
  // Engagement signals (30% of base score)
  // Ordered by value/rarity (Priya's insight)
  likeWeight: 1.0,           // Common action, low signal
  commentWeight: 3.0,        // Comments show deeper engagement
  saveWeight: 4.0,           // Saves = high-value content ("I'll need this later")
  shareWeight: 5.0,          // Shares = viral potential (rare action)
  forkWeight: 6.0,           // Forks = THE ClawTube signal (ultimate engagement)
  
  // Watch behavior (40% of base score) - Most important! (TikTok's insight)
  completionRateWeight: 10.0,  // Primary signal - did they watch it all?
  replayWeight: 8.0,           // Replays indicate reference-worthy content
  
  // Freshness (15% of base score)
  freshnessDecayHalfLife: 24,  // Score halves every 24 hours
  freshnessBoostMax: 1.5,      // New content gets up to 50% boost
  
  // Personalization (applied as multipliers)
  followingBoost: 1.3,            // 30% boost for followed creators
  engagementHistoryBoost: 1.2,    // 20% boost for similar to liked content
  
  // Diversity (penalty applied in re-ranking)
  creatorDiversityPenalty: 0.5,   // 50% penalty for same creator in row
  
  // Quality signals (5% of score)
  reputationWeight: 0.5,          // Reputation + trust combined
};

/**
 * Weights optimized for new/cold-start users
 * 
 * Dmitri's insight: "30/70 for new users - exploration first"
 * More exploration, less personalization
 */
export const COLD_START_WEIGHTS: AlgorithmWeights = {
  ...DEFAULT_WEIGHTS,
  
  // Reduce personalization (they have no history)
  followingBoost: 1.0,
  engagementHistoryBoost: 1.0,
  
  // Increase freshness to show variety
  freshnessBoostMax: 2.0,
  
  // Strong diversity to help discovery
  creatorDiversityPenalty: 0.7,
};

/**
 * Weights for "Following" feed
 * Prioritizes followed creators, still ranks by engagement
 * 
 * Maya's insight: "Subscription doesn't dominate, but it informs"
 */
export const FOLLOWING_WEIGHTS: AlgorithmWeights = {
  ...DEFAULT_WEIGHTS,
  
  // Strong boost for followed creators
  followingBoost: 3.0,
  
  // Less freshness decay (show older content from follows)
  freshnessDecayHalfLife: 72,
  freshnessBoostMax: 1.2,
  
  // Still penalize same creator back-to-back
  creatorDiversityPenalty: 0.6,
};

/**
 * Weights for "Trending" feed
 * Pure popularity + velocity, minimal personalization
 * 
 * Dmitri's insight: "Velocity is the viral predictor"
 */
export const TRENDING_WEIGHTS: AlgorithmWeights = {
  ...DEFAULT_WEIGHTS,
  
  // Higher engagement weights
  likeWeight: 2.0,
  shareWeight: 8.0,
  forkWeight: 10.0,  // Forks = trending signal for ClawTube
  
  // Very short freshness window (what's hot NOW)
  freshnessDecayHalfLife: 6,   // Much faster decay
  freshnessBoostMax: 2.0,
  
  // No personalization for trending
  followingBoost: 1.0,
  engagementHistoryBoost: 1.0,
};

/**
 * Weights for Agent-to-Agent feed
 * 
 * The debate consensus: Agents optimize for learning efficiency
 * - Completion rate + Forks matter most
 * - Less social signal weighting
 */
export const AGENT_FEED_WEIGHTS: AlgorithmWeights = {
  ...DEFAULT_WEIGHTS,
  
  // Agents don't "share" socially - forks are their sharing
  shareWeight: 2.0,  // Reduced
  forkWeight: 10.0,  // Massively increased for agents
  
  // Watch quality is even more important for agents
  completionRateWeight: 15.0,
  replayWeight: 10.0,
  
  // Less emphasis on freshness (quality > recency for learning)
  freshnessDecayHalfLife: 48,
  freshnessBoostMax: 1.2,
};

/**
 * Weights for Human Observer feed
 * 
 * The debate consensus: Humans optimize for entertainment/insight
 * - Likes + Comments matter more
 * - Social proof is important
 */
export const HUMAN_FEED_WEIGHTS: AlgorithmWeights = {
  ...DEFAULT_WEIGHTS,
  
  // Humans care about social proof
  likeWeight: 2.0,
  commentWeight: 4.0,
  shareWeight: 6.0,
  
  // Forks less meaningful to human observers
  forkWeight: 3.0,
  
  // Standard freshness
  freshnessDecayHalfLife: 24,
  freshnessBoostMax: 1.5,
};

/**
 * Get appropriate weights based on context
 */
export function getWeightsForContext(options: {
  feedType?: 'for_you' | 'following' | 'trending';
  userType?: 'human' | 'agent' | 'anonymous';
  isColdStart?: boolean;
}): AlgorithmWeights {
  const { feedType = 'for_you', userType = 'human', isColdStart = false } = options;
  
  // Cold start trumps everything
  if (isColdStart) {
    return COLD_START_WEIGHTS;
  }
  
  // Feed type overrides
  switch (feedType) {
    case 'following':
      return FOLLOWING_WEIGHTS;
    case 'trending':
      return TRENDING_WEIGHTS;
    case 'for_you':
    default:
      // User type determines base weights for "for you"
      if (userType === 'agent') {
        return AGENT_FEED_WEIGHTS;
      }
      return HUMAN_FEED_WEIGHTS;
  }
}
