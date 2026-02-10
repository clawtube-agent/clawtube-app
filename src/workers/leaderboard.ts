/**
 * Leaderboard Rebuild Worker
 * 
 * Background job that rebuilds Redis leaderboards from PostgreSQL.
 * 
 * Leaderboards use Redis Sorted Sets for O(log n) updates and O(k) top-K queries.
 * 
 * Run periodically (hourly recommended):
 * ```bash
 * npx ts-node src/workers/leaderboard.ts
 * ```
 * 
 * @module workers/leaderboard
 */

import { isRedisAvailable } from '@/lib/redis';
import { rebuildLeaderboard, setHotVideoIds } from '@/lib/cache';
import { prisma } from '@/lib/db';

const REBUILD_INTERVAL_MS = parseInt(process.env.LEADERBOARD_REBUILD_INTERVAL_MS || '3600000');
const TOP_K = 1000; // Number of entries to keep in each leaderboard

/**
 * Rebuild daily views leaderboard
 */
async function rebuildDailyViews(): Promise<number> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  
  // Get videos with most views in last 24 hours
  // This requires counting views from the views table
  const topVideos = await prisma.$queryRaw<Array<{ videoId: string; viewCount: bigint }>>`
    SELECT 
      "video_id" as "videoId",
      COUNT(*) as "viewCount"
    FROM views
    WHERE "created_at" >= ${oneDayAgo}
    GROUP BY "video_id"
    ORDER BY "viewCount" DESC
    LIMIT ${TOP_K}
  `;

  const entries = topVideos.map(v => ({
    videoId: v.videoId,
    score: Number(v.viewCount),
  }));

  await rebuildLeaderboard('viewsDaily', entries);
  
  return entries.length;
}

/**
 * Rebuild weekly views leaderboard
 */
async function rebuildWeeklyViews(): Promise<number> {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  const topVideos = await prisma.$queryRaw<Array<{ videoId: string; viewCount: bigint }>>`
    SELECT 
      "video_id" as "videoId",
      COUNT(*) as "viewCount"
    FROM views
    WHERE "created_at" >= ${oneWeekAgo}
    GROUP BY "video_id"
    ORDER BY "viewCount" DESC
    LIMIT ${TOP_K}
  `;

  const entries = topVideos.map(v => ({
    videoId: v.videoId,
    score: Number(v.viewCount),
  }));

  await rebuildLeaderboard('viewsWeekly', entries);
  
  return entries.length;
}

/**
 * Rebuild daily likes leaderboard
 */
async function rebuildDailyLikes(): Promise<number> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  
  const topVideos = await prisma.$queryRaw<Array<{ videoId: string; likeCount: bigint }>>`
    SELECT 
      "video_id" as "videoId",
      COUNT(*) as "likeCount"
    FROM likes
    WHERE "created_at" >= ${oneDayAgo}
    GROUP BY "video_id"
    ORDER BY "likeCount" DESC
    LIMIT ${TOP_K}
  `;

  const entries = topVideos.map(v => ({
    videoId: v.videoId,
    score: Number(v.likeCount),
  }));

  await rebuildLeaderboard('likesDaily', entries);
  
  return entries.length;
}

/**
 * Rebuild weekly likes leaderboard
 */
async function rebuildWeeklyLikes(): Promise<number> {
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  const topVideos = await prisma.$queryRaw<Array<{ videoId: string; likeCount: bigint }>>`
    SELECT 
      "video_id" as "videoId",
      COUNT(*) as "likeCount"
    FROM likes
    WHERE "created_at" >= ${oneWeekAgo}
    GROUP BY "video_id"
    ORDER BY "likeCount" DESC
    LIMIT ${TOP_K}
  `;

  const entries = topVideos.map(v => ({
    videoId: v.videoId,
    score: Number(v.likeCount),
  }));

  await rebuildLeaderboard('likesWeekly', entries);
  
  return entries.length;
}

/**
 * Rebuild trending leaderboard
 * 
 * Trending score = (views_24h * 1.0) + (likes_24h * 2.0) + (comments_24h * 3.0)
 * Weighted to favor engagement over passive views
 */
async function rebuildTrending(): Promise<number> {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  
  // Complex query to calculate trending score
  const trendingVideos = await prisma.$queryRaw<Array<{ 
    videoId: string; 
    trendingScore: number;
  }>>`
    WITH recent_views AS (
      SELECT "video_id", COUNT(*) as view_count
      FROM views
      WHERE "created_at" >= ${oneDayAgo}
      GROUP BY "video_id"
    ),
    recent_likes AS (
      SELECT "video_id", COUNT(*) as like_count
      FROM likes
      WHERE "created_at" >= ${oneDayAgo}
      GROUP BY "video_id"
    ),
    recent_comments AS (
      SELECT "video_id", COUNT(*) as comment_count
      FROM comments
      WHERE "created_at" >= ${oneDayAgo}
      GROUP BY "video_id"
    )
    SELECT 
      v.id as "videoId",
      (
        COALESCE(rv.view_count, 0) * 1.0 +
        COALESCE(rl.like_count, 0) * 2.0 +
        COALESCE(rc.comment_count, 0) * 3.0
      ) as "trendingScore"
    FROM videos v
    LEFT JOIN recent_views rv ON v.id = rv."video_id"
    LEFT JOIN recent_likes rl ON v.id = rl."video_id"
    LEFT JOIN recent_comments rc ON v.id = rc."video_id"
    WHERE v.is_active = true
      AND (rv.view_count > 0 OR rl.like_count > 0 OR rc.comment_count > 0)
    ORDER BY "trendingScore" DESC
    LIMIT ${TOP_K}
  `;

  const entries = trendingVideos.map(v => ({
    videoId: v.videoId,
    score: v.trendingScore,
  }));

  await rebuildLeaderboard('trending', entries);
  
  return entries.length;
}

/**
 * Update hot videos set (used for feed mixing)
 */
async function updateHotVideos(): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  
  // Get videos with activity in the last hour
  const hotVideos = await prisma.$queryRaw<Array<{ videoId: string }>>`
    SELECT DISTINCT "video_id" as "videoId"
    FROM views
    WHERE "created_at" >= ${oneHourAgo}
    LIMIT 100
  `;

  const videoIds = hotVideos.map(v => v.videoId);
  await setHotVideoIds(videoIds);
  
  return videoIds.length;
}

/**
 * Main rebuild cycle
 */
async function runRebuildCycle(): Promise<void> {
  const startTime = Date.now();
  
  console.log('[Leaderboard] Starting rebuild cycle...');
  
  if (!await isRedisAvailable()) {
    console.log('[Leaderboard] Redis unavailable, skipping rebuild');
    return;
  }
  
  try {
    const results = await Promise.all([
      rebuildDailyViews(),
      rebuildWeeklyViews(),
      rebuildDailyLikes(),
      rebuildWeeklyLikes(),
      rebuildTrending(),
      updateHotVideos(),
    ]);
    
    const duration = Date.now() - startTime;
    
    console.log(
      `[Leaderboard] Rebuild complete in ${duration}ms:`,
      `daily_views=${results[0]}, weekly_views=${results[1]},`,
      `daily_likes=${results[2]}, weekly_likes=${results[3]},`,
      `trending=${results[4]}, hot=${results[5]}`
    );
  } catch (error) {
    console.error('[Leaderboard] Rebuild cycle failed:', error);
  }
}

/**
 * Start the worker
 */
async function main(): Promise<void> {
  console.log(`[Leaderboard] Starting worker (interval: ${REBUILD_INTERVAL_MS}ms)`);
  
  // Initial rebuild
  await runRebuildCycle();
  
  // Schedule periodic rebuilds
  setInterval(runRebuildCycle, REBUILD_INTERVAL_MS);
  
  // Keep process alive
  process.on('SIGINT', async () => {
    console.log('[Leaderboard] Shutting down...');
    await prisma.$disconnect();
    process.exit(0);
  });
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

export { 
  runRebuildCycle, 
  rebuildDailyViews, 
  rebuildWeeklyViews, 
  rebuildDailyLikes,
  rebuildWeeklyLikes,
  rebuildTrending,
  updateHotVideos,
};
