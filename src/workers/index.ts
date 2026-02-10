/**
 * Background Workers Entry Point
 * 
 * Runs all background workers in a single process.
 * For production, run each worker separately for better isolation.
 * 
 * Usage:
 * ```bash
 * # Development - run all workers
 * npx ts-node src/workers/index.ts
 * 
 * # Production - run individually
 * npx ts-node src/workers/counter-sync.ts
 * npx ts-node src/workers/leaderboard.ts
 * npx ts-node src/workers/cache-warm.ts
 * ```
 * 
 * @module workers
 */

import { runSyncCycle } from './counter-sync';
import { runRebuildCycle } from './leaderboard';
import { runWarmingCycle } from './cache-warm';
import { prisma } from '@/lib/db';

const COUNTER_SYNC_INTERVAL = parseInt(process.env.COUNTER_SYNC_INTERVAL_MS || '30000');
const LEADERBOARD_INTERVAL = parseInt(process.env.LEADERBOARD_REBUILD_INTERVAL_MS || '3600000');
const CACHE_WARM_INTERVAL = 5 * 60 * 1000; // 5 minutes

async function main(): Promise<void> {
  console.log('========================================');
  console.log('  ClawTube Background Workers');
  console.log('========================================');
  console.log('');
  console.log('Workers:');
  console.log(`  - Counter Sync: every ${COUNTER_SYNC_INTERVAL / 1000}s`);
  console.log(`  - Leaderboard:  every ${LEADERBOARD_INTERVAL / 1000}s`);
  console.log(`  - Cache Warm:   every ${CACHE_WARM_INTERVAL / 1000}s`);
  console.log('');
  console.log('Starting...');
  console.log('');

  // Initial run of all workers
  await Promise.all([
    runSyncCycle(),
    runRebuildCycle(),
    runWarmingCycle(),
  ]);

  // Schedule periodic runs
  setInterval(runSyncCycle, COUNTER_SYNC_INTERVAL);
  setInterval(runRebuildCycle, LEADERBOARD_INTERVAL);
  setInterval(runWarmingCycle, CACHE_WARM_INTERVAL);

  console.log('');
  console.log('All workers started. Press Ctrl+C to stop.');

  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('');
    console.log('Shutting down workers...');
    await prisma.$disconnect();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('');
    console.log('Received SIGTERM, shutting down...');
    await prisma.$disconnect();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error('Worker startup failed:', error);
  process.exit(1);
});
