/**
 * Redis Client Configuration
 * 
 * Production-grade Redis client with:
 * - Connection pooling (via ioredis)
 * - Automatic reconnection
 * - Graceful error handling
 * - Singleton pattern for Next.js hot reloading
 * 
 * @module lib/redis
 */

import Redis, { type Redis as RedisType } from 'ioredis';

// Singleton pattern for Next.js hot reloading
const globalForRedis = globalThis as unknown as {
  redis: RedisType | undefined;
  redisSubscriber: RedisType | undefined;
};

/**
 * Redis connection configuration
 */
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0'),
  
  // Connection settings
  maxRetriesPerRequest: 3,
  retryStrategy: (times: number) => {
    if (times > 10) {
      // Stop retrying after 10 attempts
      console.error('[Redis] Max retries reached, giving up');
      return null;
    }
    // Exponential backoff: 50ms, 100ms, 200ms, ...
    return Math.min(times * 50, 2000);
  },
  
  // Performance settings
  enableReadyCheck: true,
  enableOfflineQueue: true,
  connectTimeout: 10000,
  commandTimeout: 5000,
  
  // Lazy connect for serverless environments
  lazyConnect: true,
  
  // Keep alive
  keepAlive: 30000,
};

/**
 * Create a new Redis instance with logging
 */
function createRedisClient(name: string = 'main'): RedisType {
  const client = new Redis(redisConfig);
  
  // Only log connection events in development
  if (process.env.NODE_ENV === 'development') {
    client.on('connect', () => {
      // eslint-disable-next-line no-console
      console.log(`[Redis:${name}] Connected to ${redisConfig.host}:${redisConfig.port}`);
    });
    
    client.on('ready', () => {
      // eslint-disable-next-line no-console
      console.log(`[Redis:${name}] Ready to accept commands`);
    });
    
    client.on('close', () => {
      // eslint-disable-next-line no-console
      console.log(`[Redis:${name}] Connection closed`);
    });
    
    client.on('reconnecting', (delay: number) => {
      // eslint-disable-next-line no-console
      console.log(`[Redis:${name}] Reconnecting in ${delay}ms...`);
    });
  }
  
  // Always log errors
  client.on('error', (err) => {
    console.error(`[Redis:${name}] Error:`, err.message);
  });
  
  return client;
}

/**
 * Main Redis client for commands
 * Singleton instance to prevent connection leaks in development
 */
export const redis: RedisType = globalForRedis.redis ?? createRedisClient('main');

/**
 * Separate Redis client for Pub/Sub subscriptions
 * Required because subscribed clients can't run regular commands
 */
export const redisSubscriber: RedisType = globalForRedis.redisSubscriber ?? createRedisClient('subscriber');

// Prevent multiple instances in development
if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
  globalForRedis.redisSubscriber = redisSubscriber;
}

/**
 * Ensure Redis is connected (call before first use in serverless)
 */
export async function ensureRedisConnected(): Promise<void> {
  if (redis.status !== 'ready') {
    await redis.connect();
  }
}

/**
 * Check if Redis is available
 */
export async function isRedisAvailable(): Promise<boolean> {
  try {
    await ensureRedisConnected();
    const pong = await redis.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
}

/**
 * Graceful shutdown
 */
export async function closeRedis(): Promise<void> {
  await redis.quit();
  await redisSubscriber.quit();
}

// ============================================================================
// Redis Key Prefixes & Helpers
// ============================================================================

/**
 * Key prefixes for organization and easy scanning
 */
export const REDIS_KEYS = {
  // Feed caching
  feed: (feedType: string, page: number) => `feed:${feedType}:${page}`,
  feedInvalidation: (feedType: string) => `feed:${feedType}:*`,
  
  // Video counters (real-time)
  videoViews: (videoId: string) => `video:${videoId}:views`,
  videoLikes: (videoId: string) => `video:${videoId}:likes`,
  
  // User interactions (cached state)
  userInteractions: (userId: string, videoId: string) => 
    `user:${userId}:interactions:${videoId}`,
  
  // Like tracking (for toggle logic)
  like: (videoId: string, userType: string, userId: string) => 
    `like:${videoId}:${userType}:${userId}`,
  
  // Save tracking
  save: (videoId: string, userType: string, userId: string) => 
    `save:${videoId}:${userType}:${userId}`,
  
  // Follow tracking
  follow: (followerId: string, followingId: string) => 
    `follow:${followerId}:${followingId}`,
  
  // User sessions
  session: (userId: string) => `session:${userId}`,
  
  // Rate limiting
  rateLimit: (endpoint: string, identifier: string) => 
    `ratelimit:${endpoint}:${identifier}`,
  
  // Leaderboards (sorted sets)
  leaderboard: {
    viewsDaily: 'leaderboard:views:daily',
    viewsWeekly: 'leaderboard:views:weekly',
    likesDaily: 'leaderboard:likes:daily',
    likesWeekly: 'leaderboard:likes:weekly',
    trending: 'leaderboard:trending',
  },
  
  // Hot videos set (for feed mixing)
  hotVideos: 'hot:videos',
  
  // Background job queues
  queue: {
    likes: 'queue:likes',
    views: 'queue:views',
    counterSync: 'queue:counter-sync',
  },
  
  // Pub/Sub channels
  pubsub: {
    views: 'pubsub:views',
    likes: 'pubsub:likes',
    comments: 'pubsub:comments',
  },
} as const;

/**
 * Cache TTL values in seconds
 */
export const CACHE_TTL = {
  feed: parseInt(process.env.CACHE_TTL_FEED || '60'),
  interactions: parseInt(process.env.CACHE_TTL_INTERACTIONS || '300'),
  session: parseInt(process.env.CACHE_TTL_SESSION || '86400'),
  hotVideos: 300, // 5 minutes
  leaderboardDaily: 86400, // 24 hours
  leaderboardWeekly: 604800, // 7 days
} as const;

// ============================================================================
// Type Definitions
// ============================================================================

export interface ViewUpdate {
  videoId: string;
  views: number;
  timestamp: number;
}

export interface LikeUpdate {
  videoId: string;
  userId: string;
  userType: string;
  action: 'like' | 'unlike';
  timestamp: number;
}

export interface CachedInteractions {
  liked: boolean;
  saved: boolean;
  following: boolean;
  likes: number;
  commentCount: number;
}

// ============================================================================
// Pub/Sub Helpers
// ============================================================================

/**
 * Publish a view update for real-time subscriptions
 */
export async function publishViewUpdate(videoId: string, views: number): Promise<void> {
  const update: ViewUpdate = {
    videoId,
    views,
    timestamp: Date.now(),
  };
  await redis.publish(REDIS_KEYS.pubsub.views, JSON.stringify(update));
}

/**
 * Publish a like update for real-time subscriptions
 */
export async function publishLikeUpdate(
  videoId: string, 
  userId: string, 
  userType: string, 
  action: 'like' | 'unlike'
): Promise<void> {
  const update: LikeUpdate = {
    videoId,
    userId,
    userType,
    action,
    timestamp: Date.now(),
  };
  await redis.publish(REDIS_KEYS.pubsub.likes, JSON.stringify(update));
}

/**
 * Subscribe to view updates
 */
export function subscribeToViews(callback: (update: ViewUpdate) => void): void {
  redisSubscriber.subscribe(REDIS_KEYS.pubsub.views);
  redisSubscriber.on('message', (channel, message) => {
    if (channel === REDIS_KEYS.pubsub.views) {
      callback(JSON.parse(message));
    }
  });
}

/**
 * Subscribe to like updates
 */
export function subscribeToLikes(callback: (update: LikeUpdate) => void): void {
  redisSubscriber.subscribe(REDIS_KEYS.pubsub.likes);
  redisSubscriber.on('message', (channel, message) => {
    if (channel === REDIS_KEYS.pubsub.likes) {
      callback(JSON.parse(message));
    }
  });
}

export default redis;
