/**
 * Cache Warming Worker
 * 
 * Pre-populates Redis caches during low-traffic periods.
 * 
 * This ensures:
 * 1. Cold starts have cached data
 * 2. Popular feeds are always fast
 * 3. Counter accuracy after Redis restart
 * 
 * Run on startup and periodically:
 * ```bash
 * npx ts-node src/workers/cache-warm.ts
 * ```
 * 
 * @module workers/cache-warm
 */

import { isRedisAvailable } from '@/lib/redis';
import { cacheFeed, initializeCounters } from '@/lib/cache';
import { getPersonalizedFeed } from '@/lib/algorithm';
import { prisma } from '@/lib/db';

const WARM_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const FEED_TYPES = ['for_you', 'trending'] as const;
const PAGES_TO_WARM = 3; // First 3 pages of each feed
const VIDEOS_TO_WARM = 1000; // Top 1000 videos by views

/**
 * Warm feed caches
 */
async function warmFeedCaches(): Promise<number> {
  let warmed = 0;
  
  for (const feedType of FEED_TYPES) {
    for (let page = 0; page < PAGES_TO_WARM; page++) {
      try {
        // Fetch feed (will be computed since cache is cold)
        const feed = await getPersonalizedFeed({
          limit: 10,
          feedType,
        });
        
        // Strip internal data
        const videos = feed.videos.map(({ _score, _breakdown, ...video }) => video);
        
        // Cache it
        await cacheFeed(feedType, page, {
          videos,
          nextCursor: feed.nextCursor,
          feedType: feed.feedType,
        });
        
        warmed++;
      } catch (error) {
        console.error(`[CacheWarm] Failed to warm ${feedType} page ${page}:`, error);
      }
    }
  }
  
  return warmed;
}

/**
 * Warm video counters (views, likes)
 */
async function warmVideoCounters(): Promise<number> {
  // Get top videos by views
  const topVideos = await prisma.video.findMany({
    where: { isActive: true },
    orderBy: { views: 'desc' },
    take: VIDEOS_TO_WARM,
    select: {
      id: true,
      views: true,
      likes: true,
    },
  });
  
  let warmed = 0;
  
  for (const video of topVideos) {
    try {
      await initializeCounters(video.id, video.views, video.likes);
      warmed++;
    } catch (error) {
      console.error(`[CacheWarm] Failed to warm counters for ${video.id}:`, error);
    }
  }
  
  return warmed;
}

/**
 * Warm recent video counters (last 24 hours)
 * These are most likely to be accessed
 */
async function warmRecentVideoCounters(): Promise<number> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  
  const recentVideos = await prisma.video.findMany({
    where: {
      isActive: true,
      createdAt: { gte: oneDayAgo },
    },
    select: {
      id: true,
      views: true,
      likes: true,
    },
  });
  
  let warmed = 0;
  
  for (const video of recentVideos) {
    try {
      await initializeCounters(video.id, video.views, video.likes);
      warmed++;
    } catch (error) {
      console.error(`[CacheWarm] Failed to warm recent counters for ${video.id}:`, error);
    }
  }
  
  return warmed;
}

/**
 * Main warming cycle
 */
async function runWarmingCycle(): Promise<void> {
  const startTime = Date.now();
  
  console.log('[CacheWarm] Starting warming cycle...');
  
  if (!await isRedisAvailable()) {
    console.log('[CacheWarm] Redis unavailable, skipping warming');
    return;
  }
  
  try {
    const [feedsWarmed, countersWarmed, recentWarmed] = await Promise.all([
      warmFeedCaches(),
      warmVideoCounters(),
      warmRecentVideoCounters(),
    ]);
    
    const duration = Date.now() - startTime;
    
    console.log(
      `[CacheWarm] Warming complete in ${duration}ms:`,
      `feeds=${feedsWarmed}, top_videos=${countersWarmed}, recent_videos=${recentWarmed}`
    );
  } catch (error) {
    console.error('[CacheWarm] Warming cycle failed:', error);
  }
}

/**
 * Start the worker
 */
async function main(): Promise<void> {
  console.log(`[CacheWarm] Starting worker (interval: ${WARM_INTERVAL_MS}ms)`);
  
  // Initial warming
  await runWarmingCycle();
  
  // Schedule periodic warming
  setInterval(runWarmingCycle, WARM_INTERVAL_MS);
  
  // Keep process alive
  process.on('SIGINT', async () => {
    console.log('[CacheWarm] Shutting down...');
    await prisma.$disconnect();
    process.exit(0);
  });
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

export { runWarmingCycle, warmFeedCaches, warmVideoCounters, warmRecentVideoCounters };
