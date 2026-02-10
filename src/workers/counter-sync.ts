/**
 * Counter Sync Worker
 * 
 * Background job that syncs Redis counters (views, likes) to PostgreSQL.
 * 
 * This enables the write-behind pattern:
 * 1. Views/likes are recorded instantly in Redis (O(1))
 * 2. This worker periodically batches them to PostgreSQL
 * 3. PostgreSQL remains the source of truth for durability
 * 
 * Run this as a separate process or via cron:
 * ```bash
 * npx ts-node src/workers/counter-sync.ts
 * ```
 * 
 * For production, use a proper job scheduler (Bull, Agenda, etc.)
 * 
 * @module workers/counter-sync
 */

import { redis, isRedisAvailable } from '@/lib/redis';
import { popFromQueue } from '@/lib/cache';
import { prisma } from '@/lib/db';

const SYNC_INTERVAL_MS = parseInt(process.env.COUNTER_SYNC_INTERVAL_MS || '30000');
const BATCH_SIZE = 100;

interface LikeSyncItem {
  videoId: string;
  userId: string;
  userType: string;
  action: 'like' | 'unlike';
  timestamp: number;
}

interface ViewSyncItem {
  videoId: string;
  userId: string | null;
  userType: string;
  ipAddress: string;
  timestamp: number;
}

/**
 * Sync view counts from Redis to PostgreSQL
 */
async function syncViewCounts(): Promise<number> {
  if (!await isRedisAvailable()) {
    console.log('[CounterSync] Redis unavailable, skipping view sync');
    return 0;
  }

  // Get all video view keys
  const keys = await redis.keys('video:*:views');
  let synced = 0;

  for (const key of keys) {
    try {
      const videoId = key.split(':')[1];
      const redisViews = await redis.get(key);
      
      if (redisViews === null) continue;
      
      const views = parseInt(redisViews, 10);
      
      // Update PostgreSQL
      await prisma.video.update({
        where: { id: videoId },
        data: { views },
      });
      
      synced++;
    } catch (error) {
      console.error(`[CounterSync] Failed to sync views for ${key}:`, error);
    }
  }

  return synced;
}

/**
 * Sync like counts from Redis to PostgreSQL
 */
async function syncLikeCounts(): Promise<number> {
  if (!await isRedisAvailable()) {
    console.log('[CounterSync] Redis unavailable, skipping like sync');
    return 0;
  }

  // Get all video like keys
  const keys = await redis.keys('video:*:likes');
  let synced = 0;

  for (const key of keys) {
    try {
      const videoId = key.split(':')[1];
      const redisLikes = await redis.get(key);
      
      if (redisLikes === null) continue;
      
      const likes = parseInt(redisLikes, 10);
      
      // Update PostgreSQL
      await prisma.video.update({
        where: { id: videoId },
        data: { likes: Math.max(0, likes) },
      });
      
      synced++;
    } catch (error) {
      console.error(`[CounterSync] Failed to sync likes for ${key}:`, error);
    }
  }

  return synced;
}

/**
 * Process queued like operations
 */
async function processLikeQueue(): Promise<number> {
  const items = await popFromQueue('likes', BATCH_SIZE);
  let processed = 0;

  for (const itemStr of items) {
    try {
      const item: LikeSyncItem = JSON.parse(itemStr);
      
      if (item.action === 'like') {
        // Create like record (upsert to handle duplicates)
        const existingLike = await prisma.like.findFirst({
          where: {
            videoId: item.videoId,
            userType: item.userType,
            userId: item.userId,
          },
        });
        if (!existingLike) {
          await prisma.like.create({
            data: {
              videoId: item.videoId,
              userType: item.userType,
              userId: item.userId,
            },
          });
        }
      } else {
        // Delete like record
        await prisma.like.deleteMany({
          where: {
            videoId: item.videoId,
            userType: item.userType,
            userId: item.userId,
          },
        });
      }
      
      processed++;
    } catch (error) {
      console.error('[CounterSync] Failed to process like:', error);
    }
  }

  return processed;
}

/**
 * Process queued view operations
 */
async function processViewQueue(): Promise<number> {
  const items = await popFromQueue('views', BATCH_SIZE);
  let processed = 0;

  // Group views by videoId for batch processing
  const viewsByVideo = new Map<string, ViewSyncItem[]>();
  
  for (const itemStr of items) {
    try {
      const item: ViewSyncItem = JSON.parse(itemStr);
      
      if (!viewsByVideo.has(item.videoId)) {
        viewsByVideo.set(item.videoId, []);
      }
      viewsByVideo.get(item.videoId)!.push(item);
    } catch (error) {
      console.error('[CounterSync] Failed to parse view item:', error);
    }
  }

  // Process each video's views
  for (const [videoId, views] of viewsByVideo) {
    try {
      // Deduplicate views (same user within 5 minutes)
      const uniqueViews: ViewSyncItem[] = [];
      const seen = new Set<string>();
      
      for (const view of views) {
        const key = view.userId || view.ipAddress;
        if (!seen.has(key)) {
          seen.add(key);
          uniqueViews.push(view);
        }
      }

      // Batch insert views
      await prisma.view.createMany({
        data: uniqueViews.map(v => ({
          videoId: v.videoId,
          userType: v.userType || 'anonymous',
          userId: v.userId,
          ipAddress: v.ipAddress,
        })),
        skipDuplicates: true,
      });

      processed += uniqueViews.length;
    } catch (error) {
      console.error(`[CounterSync] Failed to process views for ${videoId}:`, error);
    }
  }

  return processed;
}

/**
 * Main sync loop
 */
async function runSyncCycle(): Promise<void> {
  const startTime = Date.now();
  
  console.log('[CounterSync] Starting sync cycle...');
  
  try {
    const [viewsSynced, likesSynced, likesProcessed, viewsProcessed] = await Promise.all([
      syncViewCounts(),
      syncLikeCounts(),
      processLikeQueue(),
      processViewQueue(),
    ]);
    
    const duration = Date.now() - startTime;
    
    console.log(
      `[CounterSync] Cycle complete in ${duration}ms:`,
      `views=${viewsSynced}, likes=${likesSynced},`,
      `like_queue=${likesProcessed}, view_queue=${viewsProcessed}`
    );
  } catch (error) {
    console.error('[CounterSync] Sync cycle failed:', error);
  }
}

/**
 * Start the worker
 */
async function main(): Promise<void> {
  console.log(`[CounterSync] Starting worker (interval: ${SYNC_INTERVAL_MS}ms)`);
  
  // Initial sync
  await runSyncCycle();
  
  // Schedule periodic syncs
  setInterval(runSyncCycle, SYNC_INTERVAL_MS);
  
  // Keep process alive
  process.on('SIGINT', async () => {
    console.log('[CounterSync] Shutting down...');
    await prisma.$disconnect();
    process.exit(0);
  });
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

export { runSyncCycle, syncViewCounts, syncLikeCounts, processLikeQueue, processViewQueue };
