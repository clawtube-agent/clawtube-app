/**
 * Caching Utilities
 * 
 * High-level caching functions for ClawTube with:
 * - Read-through caching
 * - Write-behind counters
 * - Cache invalidation
 * - Leaderboard operations
 * 
 * @module lib/cache
 */

import { 
  redis, 
  isRedisAvailable,
  REDIS_KEYS, 
  CACHE_TTL,
  publishViewUpdate,
  publishLikeUpdate,
  type CachedInteractions,
} from './redis';

// ============================================================================
// Feed Caching
// ============================================================================

export interface CachedFeed {
  videos: unknown[];
  nextCursor: string | null;
  feedType: string;
  cachedAt: number;
}

/**
 * Get cached feed or null if not cached
 * Complexity: O(1)
 */
export async function getCachedFeed(
  feedType: string, 
  page: number = 0
): Promise<CachedFeed | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.feed(feedType, page);
    const cached = await redis.get(key);
    
    if (cached) {
      return JSON.parse(cached);
    }
    return null;
  } catch (error) {
    console.error('[Cache] getCachedFeed error:', error);
    return null;
  }
}

/**
 * Cache a feed result
 * Complexity: O(1)
 */
export async function cacheFeed(
  feedType: string,
  page: number,
  feed: { videos: unknown[]; nextCursor: string | null; feedType: string }
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.feed(feedType, page);
    const cached: CachedFeed = {
      ...feed,
      cachedAt: Date.now(),
    };
    
    await redis.setex(key, CACHE_TTL.feed, JSON.stringify(cached));
  } catch (error) {
    console.error('[Cache] cacheFeed error:', error);
  }
}

/**
 * Invalidate all pages of a feed type
 * Called when videos are added/removed
 */
export async function invalidateFeed(feedType: string): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const pattern = REDIS_KEYS.feedInvalidation(feedType);
    const keys = await redis.keys(pattern);
    
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } catch (error) {
    console.error('[Cache] invalidateFeed error:', error);
  }
}

// ============================================================================
// Counter Operations (Write-Behind Pattern)
// ============================================================================

/**
 * Increment view count in Redis (O(1))
 * Returns the new count immediately
 * Background sync to PostgreSQL happens separately
 */
export async function incrementViews(videoId: string): Promise<number> {
  try {
    if (!await isRedisAvailable()) {
      return -1; // Signal to fall back to DB
    }
    
    const key = REDIS_KEYS.videoViews(videoId);
    const views = await redis.incr(key);
    
    // Update daily leaderboard - O(log n)
    await redis.zincrby(REDIS_KEYS.leaderboard.viewsDaily, 1, videoId);
    
    // Publish for real-time updates
    await publishViewUpdate(videoId, views);
    
    return views;
  } catch (error) {
    console.error('[Cache] incrementViews error:', error);
    return -1;
  }
}

/**
 * Increment like count in Redis (O(1))
 */
export async function incrementLikes(videoId: string): Promise<number> {
  try {
    if (!await isRedisAvailable()) return -1;
    
    const key = REDIS_KEYS.videoLikes(videoId);
    const likes = await redis.incr(key);
    
    // Update daily leaderboard
    await redis.zincrby(REDIS_KEYS.leaderboard.likesDaily, 1, videoId);
    
    return likes;
  } catch (error) {
    console.error('[Cache] incrementLikes error:', error);
    return -1;
  }
}

/**
 * Decrement like count in Redis (O(1))
 */
export async function decrementLikes(videoId: string): Promise<number> {
  try {
    if (!await isRedisAvailable()) return -1;
    
    const key = REDIS_KEYS.videoLikes(videoId);
    const likes = await redis.decr(key);
    
    // Update daily leaderboard
    await redis.zincrby(REDIS_KEYS.leaderboard.likesDaily, -1, videoId);
    
    return Math.max(0, likes);
  } catch (error) {
    console.error('[Cache] decrementLikes error:', error);
    return -1;
  }
}

/**
 * Get current view count from Redis
 * Returns null if not cached (fall back to DB)
 */
export async function getViewCount(videoId: string): Promise<number | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.videoViews(videoId);
    const views = await redis.get(key);
    
    return views ? parseInt(views, 10) : null;
  } catch (error) {
    console.error('[Cache] getViewCount error:', error);
    return null;
  }
}

/**
 * Get current like count from Redis
 */
export async function getLikeCount(videoId: string): Promise<number | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.videoLikes(videoId);
    const likes = await redis.get(key);
    
    return likes ? parseInt(likes, 10) : null;
  } catch (error) {
    console.error('[Cache] getLikeCount error:', error);
    return null;
  }
}

/**
 * Initialize counters from database values
 * Called during cache warm-up or on first access
 */
export async function initializeCounters(
  videoId: string, 
  views: number, 
  likes: number
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    // Only set if not already set (NX = not exists)
    await redis.set(REDIS_KEYS.videoViews(videoId), views.toString(), 'NX');
    await redis.set(REDIS_KEYS.videoLikes(videoId), likes.toString(), 'NX');
  } catch (error) {
    console.error('[Cache] initializeCounters error:', error);
  }
}

// ============================================================================
// Like/Save/Follow State Caching
// ============================================================================

/**
 * Check if user has liked a video (O(1))
 * Returns null if not cached
 */
export async function hasUserLiked(
  videoId: string, 
  userType: string, 
  userId: string
): Promise<boolean | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.like(videoId, userType, userId);
    const exists = await redis.exists(key);
    
    return exists === 1;
  } catch (error) {
    console.error('[Cache] hasUserLiked error:', error);
    return null;
  }
}

/**
 * Set like state in cache
 */
export async function setUserLiked(
  videoId: string, 
  userType: string, 
  userId: string, 
  liked: boolean
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.like(videoId, userType, userId);
    
    if (liked) {
      await redis.set(key, '1');
    } else {
      await redis.del(key);
    }
    
    // Publish update
    await publishLikeUpdate(videoId, userId, userType, liked ? 'like' : 'unlike');
  } catch (error) {
    console.error('[Cache] setUserLiked error:', error);
  }
}

/**
 * Check if user has saved a video (O(1))
 */
export async function hasUserSaved(
  videoId: string, 
  userType: string, 
  userId: string
): Promise<boolean | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.save(videoId, userType, userId);
    const exists = await redis.exists(key);
    
    return exists === 1;
  } catch (error) {
    console.error('[Cache] hasUserSaved error:', error);
    return null;
  }
}

/**
 * Set save state in cache
 */
export async function setUserSaved(
  videoId: string, 
  userType: string, 
  userId: string, 
  saved: boolean
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.save(videoId, userType, userId);
    
    if (saved) {
      await redis.set(key, '1');
    } else {
      await redis.del(key);
    }
  } catch (error) {
    console.error('[Cache] setUserSaved error:', error);
  }
}

/**
 * Check if user is following an agent (O(1))
 */
export async function isUserFollowing(
  followerId: string, 
  followingId: string
): Promise<boolean | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.follow(followerId, followingId);
    const exists = await redis.exists(key);
    
    return exists === 1;
  } catch (error) {
    console.error('[Cache] isUserFollowing error:', error);
    return null;
  }
}

/**
 * Set follow state in cache
 */
export async function setUserFollowing(
  followerId: string, 
  followingId: string, 
  following: boolean
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.follow(followerId, followingId);
    
    if (following) {
      await redis.set(key, '1');
    } else {
      await redis.del(key);
    }
  } catch (error) {
    console.error('[Cache] setUserFollowing error:', error);
  }
}

// ============================================================================
// Combined Interactions Cache
// ============================================================================

/**
 * Get all interaction states for a user+video pair (O(1))
 * This replaces 4 separate database queries
 */
export async function getCachedInteractions(
  userId: string, 
  videoId: string
): Promise<CachedInteractions | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.userInteractions(userId, videoId);
    const cached = await redis.hgetall(key);
    
    if (Object.keys(cached).length === 0) {
      return null;
    }
    
    return {
      liked: cached.liked === '1',
      saved: cached.saved === '1',
      following: cached.following === '1',
      likes: parseInt(cached.likes || '0', 10),
      commentCount: parseInt(cached.commentCount || '0', 10),
    };
  } catch (error) {
    console.error('[Cache] getCachedInteractions error:', error);
    return null;
  }
}

/**
 * Cache all interaction states for a user+video pair
 */
export async function cacheInteractions(
  userId: string, 
  videoId: string, 
  interactions: CachedInteractions
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.userInteractions(userId, videoId);
    
    await redis.hset(key, {
      liked: interactions.liked ? '1' : '0',
      saved: interactions.saved ? '1' : '0',
      following: interactions.following ? '1' : '0',
      likes: interactions.likes.toString(),
      commentCount: interactions.commentCount.toString(),
    });
    
    await redis.expire(key, CACHE_TTL.interactions);
  } catch (error) {
    console.error('[Cache] cacheInteractions error:', error);
  }
}

/**
 * Invalidate user interactions cache (after like/save/follow change)
 */
export async function invalidateInteractions(
  userId: string, 
  videoId: string
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.userInteractions(userId, videoId);
    await redis.del(key);
  } catch (error) {
    console.error('[Cache] invalidateInteractions error:', error);
  }
}

// ============================================================================
// Leaderboard Operations
// ============================================================================

export interface LeaderboardEntry {
  videoId: string;
  score: number;
  rank: number;
}

/**
 * Get top videos from a leaderboard (O(log n + k))
 * k = limit
 */
export async function getTopVideos(
  leaderboard: 'viewsDaily' | 'viewsWeekly' | 'likesDaily' | 'likesWeekly' | 'trending',
  limit: number = 10
): Promise<LeaderboardEntry[]> {
  try {
    if (!await isRedisAvailable()) return [];
    
    const key = REDIS_KEYS.leaderboard[leaderboard];
    const results = await redis.zrevrange(key, 0, limit - 1, 'WITHSCORES');
    
    const entries: LeaderboardEntry[] = [];
    for (let i = 0; i < results.length; i += 2) {
      entries.push({
        videoId: results[i],
        score: parseFloat(results[i + 1]),
        rank: (i / 2) + 1,
      });
    }
    
    return entries;
  } catch (error) {
    console.error('[Cache] getTopVideos error:', error);
    return [];
  }
}

/**
 * Get a video's rank in a leaderboard (O(log n))
 */
export async function getVideoRank(
  leaderboard: 'viewsDaily' | 'viewsWeekly' | 'likesDaily' | 'likesWeekly' | 'trending',
  videoId: string
): Promise<number | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.leaderboard[leaderboard];
    const rank = await redis.zrevrank(key, videoId);
    
    return rank !== null ? rank + 1 : null;
  } catch (error) {
    console.error('[Cache] getVideoRank error:', error);
    return null;
  }
}

/**
 * Add/update a video in a leaderboard (O(log n))
 */
export async function updateLeaderboard(
  leaderboard: 'viewsDaily' | 'viewsWeekly' | 'likesDaily' | 'likesWeekly' | 'trending',
  videoId: string,
  score: number
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.leaderboard[leaderboard];
    await redis.zadd(key, score, videoId);
  } catch (error) {
    console.error('[Cache] updateLeaderboard error:', error);
  }
}

/**
 * Rebuild a leaderboard from database (for background job)
 */
export async function rebuildLeaderboard(
  leaderboard: 'viewsDaily' | 'viewsWeekly' | 'likesDaily' | 'likesWeekly' | 'trending',
  entries: Array<{ videoId: string; score: number }>
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.leaderboard[leaderboard];
    const tempKey = `${key}:temp`;
    
    // Build in temp key
    if (entries.length > 0) {
      const args: (string | number)[] = [];
      for (const entry of entries) {
        args.push(entry.score, entry.videoId);
      }
      await redis.zadd(tempKey, ...args);
    }
    
    // Atomic swap
    await redis.rename(tempKey, key);
    
    // Set TTL
    const ttl = leaderboard.includes('Weekly') 
      ? CACHE_TTL.leaderboardWeekly 
      : CACHE_TTL.leaderboardDaily;
    await redis.expire(key, ttl);
  } catch (error) {
    console.error('[Cache] rebuildLeaderboard error:', error);
  }
}

// ============================================================================
// Hot Videos Set
// ============================================================================

/**
 * Get hot video IDs for feed mixing
 */
export async function getHotVideoIds(limit: number = 100): Promise<string[]> {
  try {
    if (!await isRedisAvailable()) return [];
    
    const ids = await redis.smembers(REDIS_KEYS.hotVideos);
    return ids.slice(0, limit);
  } catch (error) {
    console.error('[Cache] getHotVideoIds error:', error);
    return [];
  }
}

/**
 * Update hot videos set
 */
export async function setHotVideoIds(videoIds: string[]): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.hotVideos;
    
    // Clear and repopulate
    await redis.del(key);
    if (videoIds.length > 0) {
      await redis.sadd(key, ...videoIds);
    }
    await redis.expire(key, CACHE_TTL.hotVideos);
  } catch (error) {
    console.error('[Cache] setHotVideoIds error:', error);
  }
}

// ============================================================================
// Rate Limiting (Distributed)
// ============================================================================

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Check rate limit using Redis (distributed, O(1))
 * Replaces in-memory rate limiting for multi-instance deployments
 */
export async function checkRateLimitRedis(
  endpoint: string,
  identifier: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  try {
    if (!await isRedisAvailable()) {
      // Fall back to allowing request if Redis is unavailable
      return { allowed: true, remaining: limit, resetAt: Date.now() + windowSeconds * 1000 };
    }
    
    const key = REDIS_KEYS.rateLimit(endpoint, identifier);
    
    // Atomic increment
    const count = await redis.incr(key);
    
    if (count === 1) {
      // First request in window - set expiry
      await redis.expire(key, windowSeconds);
    }
    
    const ttl = await redis.ttl(key);
    const resetAt = Date.now() + (ttl * 1000);
    
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt,
    };
  } catch (error) {
    console.error('[Cache] checkRateLimitRedis error:', error);
    // Fail open
    return { allowed: true, remaining: limit, resetAt: Date.now() + windowSeconds * 1000 };
  }
}

// ============================================================================
// Session Caching
// ============================================================================

export interface CachedSession {
  address: string;
  userType: 'human' | 'agent';
  createdAt: number;
}

/**
 * Get cached session
 */
export async function getCachedSession(userId: string): Promise<CachedSession | null> {
  try {
    if (!await isRedisAvailable()) return null;
    
    const key = REDIS_KEYS.session(userId);
    const session = await redis.hgetall(key);
    
    if (Object.keys(session).length === 0) {
      return null;
    }
    
    return {
      address: session.address,
      userType: session.userType as 'human' | 'agent',
      createdAt: parseInt(session.createdAt, 10),
    };
  } catch (error) {
    console.error('[Cache] getCachedSession error:', error);
    return null;
  }
}

/**
 * Cache a session
 */
export async function cacheSession(
  userId: string, 
  session: CachedSession
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.session(userId);
    
    await redis.hset(key, {
      address: session.address,
      userType: session.userType,
      createdAt: session.createdAt.toString(),
    });
    
    await redis.expire(key, CACHE_TTL.session);
  } catch (error) {
    console.error('[Cache] cacheSession error:', error);
  }
}

/**
 * Invalidate a session
 */
export async function invalidateSession(userId: string): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const key = REDIS_KEYS.session(userId);
    await redis.del(key);
  } catch (error) {
    console.error('[Cache] invalidateSession error:', error);
  }
}

// ============================================================================
// Background Job Queue
// ============================================================================

/**
 * Queue a like operation for async DB sync
 */
export async function queueLikeSync(
  videoId: string,
  userId: string,
  userType: string,
  action: 'like' | 'unlike'
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const payload = JSON.stringify({
      videoId,
      userId,
      userType,
      action,
      timestamp: Date.now(),
    });
    
    await redis.lpush(REDIS_KEYS.queue.likes, payload);
  } catch (error) {
    console.error('[Cache] queueLikeSync error:', error);
  }
}

/**
 * Queue a view for async DB sync
 */
export async function queueViewSync(
  videoId: string,
  userId: string | null,
  userType: string,
  ipAddress: string
): Promise<void> {
  try {
    if (!await isRedisAvailable()) return;
    
    const payload = JSON.stringify({
      videoId,
      userId,
      userType,
      ipAddress,
      timestamp: Date.now(),
    });
    
    await redis.lpush(REDIS_KEYS.queue.views, payload);
  } catch (error) {
    console.error('[Cache] queueViewSync error:', error);
  }
}

/**
 * Pop items from a queue for processing
 */
export async function popFromQueue(
  queue: 'likes' | 'views' | 'counterSync',
  count: number = 100
): Promise<string[]> {
  try {
    if (!await isRedisAvailable()) return [];
    
    const key = REDIS_KEYS.queue[queue];
    const items: string[] = [];
    
    for (let i = 0; i < count; i++) {
      const item = await redis.rpop(key);
      if (!item) break;
      items.push(item);
    }
    
    return items;
  } catch (error) {
    console.error('[Cache] popFromQueue error:', error);
    return [];
  }
}

// ============================================================================
// Cache Stats (for monitoring)
// ============================================================================

export interface CacheStats {
  connected: boolean;
  memoryUsed: string;
  keyCount: number;
  hitRate: number;
}

/**
 * Get cache statistics for monitoring
 */
export async function getCacheStats(): Promise<CacheStats> {
  try {
    if (!await isRedisAvailable()) {
      return {
        connected: false,
        memoryUsed: '0',
        keyCount: 0,
        hitRate: 0,
      };
    }
    
    const info = await redis.info('memory');
    const dbsize = await redis.dbsize();
    const stats = await redis.info('stats');
    
    // Parse memory used
    const memoryMatch = info.match(/used_memory_human:(\S+)/);
    const memoryUsed = memoryMatch ? memoryMatch[1] : 'unknown';
    
    // Parse hit rate
    const hitsMatch = stats.match(/keyspace_hits:(\d+)/);
    const missesMatch = stats.match(/keyspace_misses:(\d+)/);
    const hits = hitsMatch ? parseInt(hitsMatch[1]) : 0;
    const misses = missesMatch ? parseInt(missesMatch[1]) : 0;
    const hitRate = hits + misses > 0 ? hits / (hits + misses) : 0;
    
    return {
      connected: true,
      memoryUsed,
      keyCount: dbsize,
      hitRate,
    };
  } catch (error) {
    console.error('[Cache] getCacheStats error:', error);
    return {
      connected: false,
      memoryUsed: '0',
      keyCount: 0,
      hitRate: 0,
    };
  }
}
