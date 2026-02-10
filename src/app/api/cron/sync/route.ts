/**
 * Cron Job Endpoint: Queue Sync
 * 
 * Processes Redis queues and syncs to PostgreSQL.
 * Call via cron job or serverless scheduler.
 * 
 * Authentication: Requires CRON_SECRET environment variable
 * 
 * @route GET /api/cron/sync
 */

import { NextRequest, NextResponse } from 'next/server';
import { processSingleCycle, aggregateDailyAnalytics } from '@/backend/jobs/queue-processor';
import { getCacheStats } from '@/lib/cache';
import { checkDatabaseHealth, getDatabaseStats } from '@/backend/db/client';

// Verify cron secret to prevent unauthorized access
function verifyCronSecret(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    // In development, allow without secret
    return process.env.NODE_ENV === 'development';
  }
  
  const authHeader = request.headers.get('authorization');
  return authHeader === `Bearer ${cronSecret}`;
}

/**
 * GET /api/cron/sync
 * 
 * Triggers a single sync cycle:
 * - Processes like queue
 * - Processes view queue
 * - Syncs counters to database
 * 
 * Returns processing stats
 */
export async function GET(request: NextRequest) {
  // Verify authentication
  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const startTime = performance.now();

  try {
    // Get system health
    const [cacheStats, dbHealth, dbStats] = await Promise.all([
      getCacheStats(),
      checkDatabaseHealth(),
      getDatabaseStats(),
    ]);

    if (!cacheStats.connected) {
      return NextResponse.json(
        { 
          error: 'Redis not available',
          health: { redis: false, database: dbHealth },
        },
        { status: 503 }
      );
    }

    if (!dbHealth) {
      return NextResponse.json(
        { 
          error: 'Database not available',
          health: { redis: cacheStats.connected, database: false },
        },
        { status: 503 }
      );
    }

    // Process queues
    const result = await processSingleCycle();
    
    const duration = performance.now() - startTime;

    return NextResponse.json({
      success: true,
      duration: `${duration.toFixed(2)}ms`,
      processed: {
        likes: result.likes.processed,
        views: result.views.processed,
      },
      errors: {
        likes: result.likes.errors,
        views: result.views.errors,
      },
      health: {
        redis: {
          connected: cacheStats.connected,
          memoryUsed: cacheStats.memoryUsed,
          keyCount: cacheStats.keyCount,
          hitRate: (cacheStats.hitRate * 100).toFixed(2) + '%',
        },
        database: {
          connected: dbStats.connected,
          poolSize: dbStats.poolSize,
          activeConnections: dbStats.activeConnections,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Cron:sync] Error:', error);
    
    return NextResponse.json(
      { 
        error: 'Sync failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/cron/sync
 * 
 * Triggers daily analytics aggregation
 * Call once per day via scheduler
 */
export async function POST(request: NextRequest) {
  // Verify authentication
  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const startTime = performance.now();

  try {
    // Check which operation to run
    const { searchParams } = new URL(request.url);
    const operation = searchParams.get('operation') || 'sync';

    if (operation === 'aggregate') {
      // Run daily analytics aggregation
      await aggregateDailyAnalytics();
      
      const duration = performance.now() - startTime;
      
      return NextResponse.json({
        success: true,
        operation: 'aggregate',
        duration: `${duration.toFixed(2)}ms`,
        timestamp: new Date().toISOString(),
      });
    }

    // Default: run sync
    const result = await processSingleCycle();
    
    const duration = performance.now() - startTime;

    return NextResponse.json({
      success: true,
      operation: 'sync',
      duration: `${duration.toFixed(2)}ms`,
      processed: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[Cron:sync] Error:', error);
    
    return NextResponse.json(
      { 
        error: 'Operation failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
