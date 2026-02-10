/**
 * Background Queue Processor
 * 
 * Processes Redis queues and syncs to PostgreSQL:
 * - Like sync queue
 * - View sync queue
 * - Counter sync queue
 * - Analytics aggregation
 * 
 * Run as a separate process or serverless function
 * 
 * @module backend/jobs/queue-processor
 */

import { popFromQueue, getCacheStats } from '@/lib/cache';
import { prisma, batchInsertInteractions, batchUpdateViewCounts } from '@/backend/db/client';

// ============================================================================
// Queue Processor Configuration
// ============================================================================

const BATCH_SIZE = 100;
const PROCESS_INTERVAL_MS = 5000; // 5 seconds
const _MAX_RETRIES = 3;

interface QueueItem {
  videoId: string;
  userId: string | null;
  userType: string;
  timestamp: number;
}

interface LikeSyncItem extends QueueItem {
  action: 'like' | 'unlike';
}

interface ViewSyncItem extends QueueItem {
  ipAddress: string;
}

// ============================================================================
// Like Queue Processor
// ============================================================================

/**
 * Process pending like operations from Redis queue
 * 
 * Batches operations for efficient database writes
 */
export async function processLikeQueue(): Promise<{ processed: number; errors: number }> {
  let processed = 0;
  let errors = 0;

  try {
    const items = await popFromQueue('likes', BATCH_SIZE);
    
    if (items.length === 0) {
      return { processed: 0, errors: 0 };
    }

    console.log(`[QueueProcessor] Processing ${items.length} like operations`);

    // Group by action type
    const likes: LikeSyncItem[] = [];
    const unlikes: LikeSyncItem[] = [];

    for (const item of items) {
      try {
        const parsed: LikeSyncItem = JSON.parse(item);
        if (parsed.action === 'like') {
          likes.push(parsed);
        } else {
          unlikes.push(parsed);
        }
      } catch (e) {
        console.error('[QueueProcessor] Failed to parse like item:', e);
        errors++;
      }
    }

    // Process likes in batch
    if (likes.length > 0) {
      const likeData = likes.map(l => ({
        videoId: l.videoId,
        userType: l.userType,
        userId: l.userId!,
      }));

      try {
        await prisma.like.createMany({
          data: likeData,
          skipDuplicates: true,
        });
        processed += likes.length;
      } catch (e) {
        console.error('[QueueProcessor] Batch like insert failed:', e);
        errors += likes.length;
      }
    }

    // Process unlikes in batch
    if (unlikes.length > 0) {
      for (const unlike of unlikes) {
        try {
          await prisma.like.deleteMany({
            where: {
              videoId: unlike.videoId,
              userType: unlike.userType,
              userId: unlike.userId!,
            },
          });
          processed++;
        } catch (e) {
          console.error('[QueueProcessor] Unlike failed:', e);
          errors++;
        }
      }
    }

    // Update video like counts
    const likeCountUpdates = new Map<string, number>();
    
    for (const like of likes) {
      likeCountUpdates.set(
        like.videoId,
        (likeCountUpdates.get(like.videoId) || 0) + 1
      );
    }
    
    for (const unlike of unlikes) {
      likeCountUpdates.set(
        unlike.videoId,
        (likeCountUpdates.get(unlike.videoId) || 0) - 1
      );
    }

    // Batch update counts
    for (const [videoId, delta] of likeCountUpdates) {
      if (delta !== 0) {
        try {
          await prisma.video.update({
            where: { id: videoId },
            data: { likes: { increment: delta } },
          });
        } catch (e) {
          console.error(`[QueueProcessor] Like count update failed for ${videoId}:`, e);
        }
      }
    }
  } catch (error) {
    console.error('[QueueProcessor] Like queue processing error:', error);
  }

  return { processed, errors };
}

// ============================================================================
// View Queue Processor
// ============================================================================

/**
 * Process pending view operations from Redis queue
 * 
 * Includes view deduplication logic
 */
export async function processViewQueue(): Promise<{ processed: number; errors: number }> {
  let processed = 0;
  let errors = 0;

  try {
    const items = await popFromQueue('views', BATCH_SIZE);
    
    if (items.length === 0) {
      return { processed: 0, errors: 0 };
    }

    console.log(`[QueueProcessor] Processing ${items.length} view operations`);

    // Parse items
    const views: ViewSyncItem[] = [];
    for (const item of items) {
      try {
        views.push(JSON.parse(item));
      } catch (e) {
        console.error('[QueueProcessor] Failed to parse view item:', e);
        errors++;
      }
    }

    // Deduplicate views (same user/IP within 5 minutes is one view)
    const deduped = new Map<string, ViewSyncItem>();
    const fiveMinutes = 5 * 60 * 1000;

    for (const view of views) {
      const key = view.userId 
        ? `${view.videoId}:${view.userId}` 
        : `${view.videoId}:${view.ipAddress}`;
      
      const existing = deduped.get(key);
      if (!existing || view.timestamp - existing.timestamp > fiveMinutes) {
        deduped.set(key, view);
      }
    }

    // Batch insert views
    const viewData = Array.from(deduped.values()).map(v => ({
      videoId: v.videoId,
      userType: v.userType || null,
      userId: v.userId,
      ipAddress: v.ipAddress,
    }));

    if (viewData.length > 0) {
      try {
        await prisma.view.createMany({
          data: viewData,
        });
        processed = viewData.length;
      } catch (e) {
        console.error('[QueueProcessor] Batch view insert failed:', e);
        errors = viewData.length;
      }
    }

    // Update video view counts
    const viewCountUpdates: { videoId: string; incrementBy: number }[] = [];
    const countMap = new Map<string, number>();
    
    for (const view of deduped.values()) {
      countMap.set(view.videoId, (countMap.get(view.videoId) || 0) + 1);
    }
    
    for (const [videoId, count] of countMap) {
      viewCountUpdates.push({ videoId, incrementBy: count });
    }

    if (viewCountUpdates.length > 0) {
      try {
        await batchUpdateViewCounts(viewCountUpdates);
      } catch (e) {
        console.error('[QueueProcessor] Batch view count update failed:', e);
      }
    }
  } catch (error) {
    console.error('[QueueProcessor] View queue processing error:', error);
  }

  return { processed, errors };
}

// ============================================================================
// Counter Sync Processor
// ============================================================================

/**
 * Sync Redis counters back to PostgreSQL periodically
 * 
 * This ensures durability of counter values
 */
export async function syncCountersToDatabase(): Promise<void> {
  try {
    const items = await popFromQueue('counterSync', BATCH_SIZE);
    
    if (items.length === 0) return;

    console.log(`[QueueProcessor] Syncing ${items.length} counter updates`);

    for (const item of items) {
      try {
        const { videoId, views, likes } = JSON.parse(item);
        
        await prisma.video.update({
          where: { id: videoId },
          data: {
            views: views,
            likes: likes,
          },
        });
      } catch (e) {
        console.error('[QueueProcessor] Counter sync failed:', e);
      }
    }
  } catch (error) {
    console.error('[QueueProcessor] Counter sync error:', error);
  }
}

// ============================================================================
// Analytics Aggregation
// ============================================================================

/**
 * Aggregate daily analytics for performance
 * 
 * Run daily via cron job
 */
export async function aggregateDailyAnalytics(): Promise<void> {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  console.log(`[QueueProcessor] Aggregating analytics for ${yesterday.toISOString()}`);

  try {
    // Aggregate video views
    const viewStats = await prisma.view.groupBy({
      by: ['videoId'],
      where: {
        createdAt: {
          gte: yesterday,
          lt: today,
        },
      },
      _count: true,
    });

    // Aggregate likes
    const likeStats = await prisma.like.groupBy({
      by: ['videoId'],
      where: {
        createdAt: {
          gte: yesterday,
          lt: today,
        },
      },
      _count: true,
    });

    // Update platform stats
    const totalViews = viewStats.reduce((sum, v) => sum + v._count, 0);
    const totalLikes = likeStats.reduce((sum, l) => sum + l._count, 0);

    await prisma.platformStats.upsert({
      where: { id: 'main' },
      create: {
        id: 'main',
        totalViews,
      },
      update: {
        totalViews: { increment: totalViews },
      },
    });

    console.log(`[QueueProcessor] Aggregated: ${totalViews} views, ${totalLikes} likes`);
  } catch (error) {
    console.error('[QueueProcessor] Analytics aggregation error:', error);
  }
}

// ============================================================================
// Main Processor Loop
// ============================================================================

let isRunning = false;
let intervalId: NodeJS.Timeout | null = null;

/**
 * Start the background queue processor
 */
export function startQueueProcessor(): void {
  if (isRunning) {
    console.warn('[QueueProcessor] Already running');
    return;
  }

  isRunning = true;
  console.log('[QueueProcessor] Starting background processor');

  intervalId = setInterval(async () => {
    try {
      // Check Redis availability
      const stats = await getCacheStats();
      if (!stats.connected) {
        console.warn('[QueueProcessor] Redis not available, skipping cycle');
        return;
      }

      // Process all queues
      const [likeResult, viewResult] = await Promise.all([
        processLikeQueue(),
        processViewQueue(),
      ]);

      if (likeResult.processed > 0 || viewResult.processed > 0) {
        console.log(
          `[QueueProcessor] Cycle complete: ` +
          `likes=${likeResult.processed}/${likeResult.errors}, ` +
          `views=${viewResult.processed}/${viewResult.errors}`
        );
      }

      // Sync counters less frequently
      await syncCountersToDatabase();
    } catch (error) {
      console.error('[QueueProcessor] Processor cycle error:', error);
    }
  }, PROCESS_INTERVAL_MS);

  // Handle graceful shutdown
  process.on('SIGTERM', stopQueueProcessor);
  process.on('SIGINT', stopQueueProcessor);
}

/**
 * Stop the background queue processor
 */
export function stopQueueProcessor(): void {
  if (!isRunning) return;

  console.log('[QueueProcessor] Stopping background processor');
  isRunning = false;

  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

/**
 * Process a single cycle (for serverless/cron invocation)
 */
export async function processSingleCycle(): Promise<{
  likes: { processed: number; errors: number };
  views: { processed: number; errors: number };
}> {
  const stats = await getCacheStats();
  if (!stats.connected) {
    console.warn('[QueueProcessor] Redis not available');
    return {
      likes: { processed: 0, errors: 0 },
      views: { processed: 0, errors: 0 },
    };
  }

  const [likeResult, viewResult] = await Promise.all([
    processLikeQueue(),
    processViewQueue(),
  ]);

  await syncCountersToDatabase();

  return {
    likes: likeResult,
    views: viewResult,
  };
}

// Export for testing
export { BATCH_SIZE, PROCESS_INTERVAL_MS };
