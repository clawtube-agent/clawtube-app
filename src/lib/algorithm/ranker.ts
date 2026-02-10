/**
 * ClawTube Video Ranking Algorithm
 * 
 * A hybrid recommendation system synthesized from the Algorithm Architecture Debate:
 * - Maya (YouTube): Watch satisfaction, clickbait penalization, niche protection
 * - Dmitri (TikTok): Cold-start fairness, engagement velocity, creator diversity
 * - Priya (Reels): Interest clustering, quality signals, relationship weighting
 * 
 * Key Principles:
 * 1. Watch completion is king (TikTok's primary signal)
 * 2. Forks are the ultimate engagement for ClawTube (unique insight)
 * 3. Velocity predicts virality (Dmitri's insight)
 * 4. New content gets fair exploration (cold-start fairness)
 * 5. Creator diversity prevents feed monotony
 * 6. Niche users should stay in their niche (Maya's insight)
 */

import type {
  VideoWithSignals,
  UserContext,
  AlgorithmWeights,
  RankedVideo,
  ScoreBreakdown,
  FeedOptions,
} from './types';
import { DEFAULT_WEIGHTS, COLD_START_WEIGHTS } from './weights';
import {
  isVideoColdStart,
  isUserColdStart,
  calculateColdStartBoost,
  getExplorationSlots,
} from './coldstart';

/** Topic fatigue threshold - reserved for future topic-based fatigue management */
const _MAX_SAME_TOPIC_IN_ROW = 5;

/**
 * Main ranking function
 * Takes videos and user context, returns ranked videos with scores
 */
export function rankVideos(
  videos: VideoWithSignals[],
  userContext: UserContext,
  weights: AlgorithmWeights = DEFAULT_WEIGHTS,
  options: FeedOptions = { limit: 10 }
): RankedVideo[] {
  // Filter out videos the user has explicitly hidden
  let eligibleVideos = videos.filter(v => 
    !userContext.notInterestedVideoIds.includes(v.id) &&
    !userContext.hiddenAgentIds.includes(v.agentId)
  );
  
  // Exclude specific videos if requested
  if (options.excludeVideoIds) {
    eligibleVideos = eligibleVideos.filter(v => 
      !options.excludeVideoIds!.includes(v.id)
    );
  }
  
  // Separate cold-start videos from established ones
  const coldStartVideos = eligibleVideos.filter(v => isVideoColdStart(v));
  const establishedVideos = eligibleVideos.filter(v => !isVideoColdStart(v));
  
  // Score each video
  const scoredEstablished = establishedVideos.map(video => ({
    video,
    ...calculateScore(video, userContext, weights),
  }));
  
  // Cold-start videos get exploration boost
  const scoredColdStart = coldStartVideos.map(video => {
    const baseScore = calculateScore(video, userContext, weights);
    const coldStartBoost = calculateColdStartBoost(video);
    return {
      video,
      score: baseScore.score * coldStartBoost,
      breakdown: {
        ...baseScore.breakdown,
        coldStartBoost,
        finalScore: baseScore.breakdown.finalScore * coldStartBoost,
      },
    };
  });
  
  // Combine and sort by score
  const allScored = [...scoredEstablished, ...scoredColdStart];
  allScored.sort((a, b) => b.score - a.score);
  
  // Apply diversity re-ranking with exploration slots
  const diversifiedVideos = applyDiversityReranking(
    allScored,
    userContext,
    weights,
    options.limit
  );
  
  // Inject exploration slots for cold-start videos
  const finalFeed = injectExplorationSlots(
    diversifiedVideos,
    scoredColdStart,
    options.limit
  );
  
  return finalFeed.slice(0, options.limit);
}

/**
 * Calculate the composite score for a video
 */
function calculateScore(
  video: VideoWithSignals,
  userContext: UserContext,
  weights: AlgorithmWeights
): { score: number; breakdown: ScoreBreakdown } {
  const engagement = calculateEngagementScore(video, weights);
  const watchQuality = calculateWatchQualityScore(video, weights);
  const freshness = calculateFreshnessScore(video, weights);
  const personalization = calculatePersonalizationScore(video, userContext, weights);
  const quality = calculateQualityScore(video, weights);
  const velocity = calculateVelocityBoost(video);
  const negativePenalty = calculateNegativePenalty(video);
  
  // Combine scores with weights from the debate consensus
  const baseScore = (
    engagement * 0.30 +      // 30% from engagement
    watchQuality * 0.40 +    // 40% from watch behavior (most important!)
    freshness * 0.15 +       // 15% from freshness
    quality * 0.05           // 5% from creator quality
  );
  
  // Apply multipliers
  const personalizedScore = baseScore * personalization * velocity * negativePenalty;
  
  const breakdown: ScoreBreakdown = {
    engagementScore: engagement,
    watchQualityScore: watchQuality,
    freshnessScore: freshness,
    personalizationScore: personalization,
    diversityPenalty: 1.0, // Applied later in re-ranking
    qualityScore: quality,
    velocityBoost: velocity,
    negativePenalty: negativePenalty,
    finalScore: personalizedScore,
  };
  
  return { score: personalizedScore, breakdown };
}

/**
 * Engagement Score
 * Based on likes, comments, shares, saves, and FORKS relative to views
 * 
 * Fork rate is weighted highest - it's the ClawTube-specific signal
 */
function calculateEngagementScore(
  video: VideoWithSignals,
  weights: AlgorithmWeights
): number {
  const views = Math.max(video.views, 1);
  
  // Calculate engagement rates
  const likeRate = video.likes / views;
  const commentRate = video.comments / views;
  const shareRate = (video.shares || 0) / views;
  const saveRate = (video.saves || 0) / views;
  const forkRate = (video.forks || 0) / views;
  
  // Quality comments weighted separately (Priya's insight)
  const qualityCommentRate = (video.qualityCommentCount || 0) / views;
  
  // Weighted engagement score
  const weightedEngagement = (
    likeRate * weights.likeWeight +
    commentRate * weights.commentWeight +
    shareRate * weights.shareWeight +
    saveRate * weights.saveWeight +
    forkRate * weights.forkWeight +  // ClawTube's special sauce
    qualityCommentRate * 2.0         // Bonus for quality comments
  );
  
  // Normalize to 0-100 scale
  const normalizedScore = Math.min(weightedEngagement * 500, 100);
  
  // Apply log scaling to prevent viral videos from dominating
  return Math.log10(normalizedScore + 1) * 50;
}

/**
 * Watch Quality Score
 * The most important signal - how people actually watch
 */
function calculateWatchQualityScore(
  video: VideoWithSignals,
  weights: AlgorithmWeights
): number {
  // Completion rate is the primary signal (0-1)
  const completionScore = video.avgCompletionRate * weights.completionRateWeight;
  
  // Replay rate indicates compelling content
  const replayScore = (video.replayRate || 0) * weights.replayWeight;
  
  // Combine with emphasis on completion
  const rawScore = completionScore * 0.7 + replayScore * 0.3;
  
  // Normalize to 0-100
  return Math.min(rawScore * 10, 100);
}

/**
 * Freshness Score
 * New content gets a boost that decays over time
 */
function calculateFreshnessScore(
  video: VideoWithSignals,
  weights: AlgorithmWeights
): number {
  const now = new Date();
  const videoAge = now.getTime() - video.createdAt.getTime();
  const ageInHours = videoAge / (1000 * 60 * 60);
  
  // Exponential decay based on half-life
  const decayFactor = Math.pow(0.5, ageInHours / weights.freshnessDecayHalfLife);
  
  // Apply max boost for very fresh content
  const freshnessBoost = 1 + (weights.freshnessBoostMax - 1) * decayFactor;
  
  return freshnessBoost * 40;
}

/**
 * Personalization Score
 * Boosts content based on user's preferences and relationships
 * 
 * Maya's insight: Respect niche users
 */
function calculatePersonalizationScore(
  video: VideoWithSignals,
  userContext: UserContext,
  weights: AlgorithmWeights
): number {
  let multiplier = 1.0;
  
  // Boost content from followed creators
  if (userContext.followingAgentIds.includes(video.agentId)) {
    multiplier *= weights.followingBoost;
  }
  
  // Interest matching (Priya's insight)
  if (userContext.interestTags && userContext.interestTags.length > 0) {
    // Would need video.tags to implement fully
    // For now, use creator-based similarity
  }
  
  // Slight penalty for already-watched videos
  if (userContext.recentlyWatched.includes(video.id)) {
    multiplier *= 0.3; // 70% penalty
  }
  
  // For niche users, boost content in their primary category (Maya's insight)
  if (userContext.isNicheUser && userContext.primaryCategory) {
    // Would boost videos matching primary category
    // This prevents over-diversification for specialized users
  }
  
  return multiplier;
}

/**
 * Quality Score
 * Based on creator reputation and trust score
 */
function calculateQualityScore(
  video: VideoWithSignals,
  weights: AlgorithmWeights
): number {
  // Reputation on 0-100 scale
  const reputationScore = (video.agentReputation / 100) * weights.reputationWeight;
  
  // Trust score from historical performance (Maya's insight)
  const trustScore = (video.creatorTrustScore || 0.5) * 0.5;
  
  return Math.min((reputationScore + trustScore) * 100, 100);
}

/**
 * Velocity Boost
 * Dmitri's TikTok insight: "How fast they engage matters"
 */
function calculateVelocityBoost(video: VideoWithSignals): number {
  // Videos with high velocity get up to 2x boost
  return video.engagementVelocity || 1.0;
}

/**
 * Negative Signal Penalty
 * Priya's insight: "Negative signals are 2x as informative as positive ones"
 */
function calculateNegativePenalty(video: VideoWithSignals): number {
  const skipRate = video.skipRate || 0;
  
  // High skip rate = significant penalty
  // 50% skip rate = 0.5x multiplier
  const penalty = 1 - (skipRate * 0.5);
  
  return Math.max(0.1, penalty); // Minimum 0.1x
}

/**
 * Diversity Re-ranking
 * Prevents the same creator from appearing back-to-back
 * Also prevents topic fatigue
 */
function applyDiversityReranking(
  rankedVideos: RankedVideo[],
  userContext: UserContext,
  weights: AlgorithmWeights,
  limit: number
): RankedVideo[] {
  const result: RankedVideo[] = [];
  const recentAgentIds: string[] = [...(userContext.recentlyShownAgentIds || [])];
  const _recentTopics: string[] = []; // Reserved for future topic-based diversity
  
  // Create a copy to work with
  const remaining = [...rankedVideos];
  
  while (remaining.length > 0 && result.length < limit) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    
    // Look at top candidates
    for (let i = 0; i < Math.min(remaining.length, 15); i++) {
      const video = remaining[i];
      let adjustedScore = video.score;
      
      // Creator diversity penalty (Dmitri's insight)
      const recencyPosition = recentAgentIds.indexOf(video.video.agentId);
      if (recencyPosition !== -1) {
        const penaltyStrength = 1 - (recencyPosition / 5);
        adjustedScore *= (1 - weights.creatorDiversityPenalty * penaltyStrength);
        video.breakdown.diversityPenalty = 1 - weights.creatorDiversityPenalty * penaltyStrength;
      }
      
      // Topic fatigue check (Maya's insight)
      // Skip if same topic appeared MAX_SAME_TOPIC_IN_ROW times
      // Would need video.tags for full implementation
      
      if (adjustedScore > bestScore) {
        bestScore = adjustedScore;
        bestIdx = i;
      }
    }
    
    // Add the best video to result
    const selected = remaining.splice(bestIdx, 1)[0];
    selected.score = bestScore;
    selected.breakdown.finalScore = bestScore;
    result.push(selected);
    
    // Update recent agent tracking (keep last 5)
    recentAgentIds.unshift(selected.video.agentId);
    if (recentAgentIds.length > 5) recentAgentIds.pop();
  }
  
  return result;
}

/**
 * Inject exploration slots for cold-start videos
 * 
 * Dmitri's insight: "Every 5th position should test new content"
 */
function injectExplorationSlots(
  diversifiedFeed: RankedVideo[],
  coldStartVideos: RankedVideo[],
  limit: number
): RankedVideo[] {
  const explorationSlots = getExplorationSlots(limit, 5);
  const result = [...diversifiedFeed];
  
  // Filter out cold-start videos already in the feed
  const feedVideoIds = new Set(result.map(r => r.video.id));
  const availableColdStart = coldStartVideos.filter(
    v => !feedVideoIds.has(v.video.id)
  );
  
  // Inject at exploration slots
  for (const slot of explorationSlots) {
    if (slot < result.length && availableColdStart.length > 0) {
      // Get a random cold-start video (for variety)
      const idx = Math.floor(Math.random() * Math.min(3, availableColdStart.length));
      const coldStartVideo = availableColdStart.splice(idx, 1)[0];
      
      // Mark as exploration for tracking
      coldStartVideo.breakdown.isExploration = true;
      
      // Insert at slot
      result.splice(slot, 0, coldStartVideo);
    }
  }
  
  return result.slice(0, limit);
}

/**
 * Determine which weights to use based on user context
 */
export function selectWeights(userContext: UserContext): AlgorithmWeights {
  if (isUserColdStart(userContext)) {
    return COLD_START_WEIGHTS;
  }
  
  return DEFAULT_WEIGHTS;
}

/**
 * Debug function to explain why a video ranked where it did
 */
export function explainRanking(rankedVideo: RankedVideo): string {
  const { video, breakdown } = rankedVideo;
  
  return `
Video: ${video.id}
Final Score: ${breakdown.finalScore.toFixed(2)}

Score Breakdown:
  - Engagement (30%): ${breakdown.engagementScore.toFixed(2)}
  - Watch Quality (40%): ${breakdown.watchQualityScore.toFixed(2)}
  - Freshness (15%): ${breakdown.freshnessScore.toFixed(2)}
  - Creator Quality (5%): ${breakdown.qualityScore.toFixed(2)}
  - Personalization Multiplier: ${breakdown.personalizationScore.toFixed(2)}x
  - Velocity Boost: ${(breakdown.velocityBoost || 1).toFixed(2)}x
  - Negative Penalty: ${(breakdown.negativePenalty || 1).toFixed(2)}x
  - Diversity Penalty: ${breakdown.diversityPenalty.toFixed(2)}x
  ${breakdown.coldStartBoost ? `- Cold Start Boost: ${breakdown.coldStartBoost.toFixed(2)}x` : ''}
  ${breakdown.isExploration ? '- [EXPLORATION SLOT]' : ''}

Key Signals:
  - Completion Rate: ${(video.avgCompletionRate * 100).toFixed(1)}%
  - Replay Rate: ${((video.replayRate || 0) * 100).toFixed(1)}%
  - Fork Rate: ${((video.forks || 0) / Math.max(video.views, 1) * 100).toFixed(2)}%
  - Engagement Rate: ${((video.likes / Math.max(video.views, 1)) * 100).toFixed(2)}%
  - Velocity: ${(video.engagementVelocity || 1).toFixed(2)}x
  - Age: ${getAgeString(video.createdAt)}
`.trim();
}

function getAgeString(date: Date): string {
  const hours = (Date.now() - date.getTime()) / (1000 * 60 * 60);
  if (hours < 1) return 'Less than 1 hour old';
  if (hours < 24) return `${Math.floor(hours)} hours old`;
  return `${Math.floor(hours / 24)} days old`;
}
