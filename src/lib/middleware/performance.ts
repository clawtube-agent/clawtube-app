/**
 * Performance Middleware
 * 
 * Middleware utilities for Next.js API routes:
 * - Response compression
 * - Edge caching headers
 * - Request timing
 * - Error handling
 * 
 * @module lib/middleware/performance
 */

import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import type { RateLimitOptions } from '@/lib/rate-limit';
import { checkRateLimitAsync, getClientIP } from '@/lib/rate-limit';

// ============================================================================
// Response Headers
// ============================================================================

/**
 * Performance-optimized response headers
 */
export const PERFORMANCE_HEADERS = {
  // Enable compression
  'Content-Encoding': 'gzip',
  
  // CORS for API access
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Agent-Id, X-Session-Token',
  
  // Security
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
} as const;

/**
 * Cache control headers for different content types
 */
export const CACHE_HEADERS = {
  // No caching for mutations
  noCache: {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
  },
  
  // Short cache for dynamic content (feeds)
  dynamic: {
    'Cache-Control': 'public, max-age=60, s-maxage=120, stale-while-revalidate=300',
    'Vary': 'Accept-Encoding, Authorization',
  },
  
  // Medium cache for semi-static content (profiles)
  semiStatic: {
    'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=1800',
    'Vary': 'Accept-Encoding',
  },
  
  // Long cache for static content (videos, thumbnails)
  static: {
    'Cache-Control': 'public, max-age=31536000, immutable',
  },
  
  // CDN edge caching
  edgeCached: {
    'Cache-Control': 'public, max-age=60',
    'CDN-Cache-Control': 'public, max-age=300',
    'Surrogate-Control': 'max-age=3600',
    'Vary': 'Accept-Encoding',
  },
} as const;

// ============================================================================
// Request Timing
// ============================================================================

/**
 * Timing context for request lifecycle
 */
export interface RequestTiming {
  startTime: number;
  dbTime: number;
  cacheTime: number;
  computeTime: number;
}

/**
 * Create a new timing context
 */
export function createTiming(): RequestTiming {
  return {
    startTime: performance.now(),
    dbTime: 0,
    cacheTime: 0,
    computeTime: 0,
  };
}

/**
 * Add timing headers to response
 */
export function addTimingHeaders(
  headers: Record<string, string>,
  timing: RequestTiming
): Record<string, string> {
  const totalTime = performance.now() - timing.startTime;
  
  return {
    ...headers,
    'X-Response-Time': `${totalTime.toFixed(2)}ms`,
    'X-DB-Time': `${timing.dbTime.toFixed(2)}ms`,
    'X-Cache-Time': `${timing.cacheTime.toFixed(2)}ms`,
    'Server-Timing': [
      `total;dur=${totalTime.toFixed(2)}`,
      `db;dur=${timing.dbTime.toFixed(2)}`,
      `cache;dur=${timing.cacheTime.toFixed(2)}`,
      `compute;dur=${timing.computeTime.toFixed(2)}`,
    ].join(', '),
  };
}

/**
 * Time an async operation
 */
export async function timeOperation<T>(
  timing: RequestTiming,
  type: 'db' | 'cache' | 'compute',
  operation: () => Promise<T>
): Promise<T> {
  const start = performance.now();
  const result = await operation();
  const duration = performance.now() - start;
  
  switch (type) {
    case 'db':
      timing.dbTime += duration;
      break;
    case 'cache':
      timing.cacheTime += duration;
      break;
    case 'compute':
      timing.computeTime += duration;
      break;
  }
  
  return result;
}

// ============================================================================
// API Route Wrapper
// ============================================================================

export interface APIHandlerOptions {
  rateLimit?: RateLimitOptions & { keyPrefix?: string };
  cache?: keyof typeof CACHE_HEADERS;
  requireAuth?: boolean;
  logSlowRequests?: boolean;
  slowThresholdMs?: number;
}

export interface APIContext {
  timing: RequestTiming;
  headers: Record<string, string>;
  ip: string;
  rateLimited: boolean;
}

type APIHandler = (
  request: NextRequest,
  context: APIContext,
  params?: { params: Promise<Record<string, string>> }
) => Promise<Response>;

/**
 * Wrap an API handler with performance middleware
 * 
 * Features:
 * - Automatic timing
 * - Rate limiting (optional)
 * - Cache headers
 * - Error handling
 * - Slow request logging
 * 
 * Usage:
 * ```typescript
 * export const GET = withPerformance(
 *   async (request, { timing, headers }) => {
 *     const data = await timeOperation(timing, 'db', () => prisma.video.findMany());
 *     return NextResponse.json(data, { headers });
 *   },
 *   { cache: 'dynamic', rateLimit: RATE_LIMITS.videosList }
 * );
 * ```
 */
export function withPerformance(
  handler: APIHandler,
  options: APIHandlerOptions = {}
): (request: NextRequest, context?: { params: Promise<Record<string, string>> }) => Promise<Response> {
  const {
    rateLimit,
    cache = 'noCache',
    logSlowRequests = true,
    slowThresholdMs = 200,
  } = options;

  return async (request: NextRequest, routeContext?: { params: Promise<Record<string, string>> }) => {
    const timing = createTiming();
    const ip = getClientIP(request.headers);
    const headers: Record<string, string> = {
      ...PERFORMANCE_HEADERS,
      ...CACHE_HEADERS[cache],
    };

    try {
      // Rate limiting
      let rateLimited = false;
      if (rateLimit) {
        const key = rateLimit.keyPrefix 
          ? `${rateLimit.keyPrefix}:${ip}` 
          : ip;
        
        const result = await timeOperation(timing, 'compute', () => 
          checkRateLimitAsync(key, rateLimit)
        );
        
        headers['X-RateLimit-Limit'] = String(rateLimit.maxRequests || 100);
        headers['X-RateLimit-Remaining'] = String(result.remaining);
        headers['X-RateLimit-Reset'] = String(Math.ceil(result.resetTime / 1000));
        
        if (!result.allowed) {
          rateLimited = true;
          headers['Retry-After'] = String(Math.ceil((result.resetTime - Date.now()) / 1000));
          
          return NextResponse.json(
            { error: 'Rate limit exceeded', retryAfter: result.resetTime },
            { status: 429, headers: addTimingHeaders(headers, timing) }
          );
        }
      }

      // Execute handler
      const context: APIContext = { timing, headers, ip, rateLimited };
      const response = await handler(request, context, routeContext);

      // Add timing headers to successful responses
      const totalTime = performance.now() - timing.startTime;
      if (logSlowRequests && totalTime > slowThresholdMs) {
        console.warn(
          `[API] Slow request: ${request.method} ${request.url} (${totalTime.toFixed(2)}ms)`
        );
      }

      // Clone response to add headers
      const finalHeaders = addTimingHeaders(headers, timing);
      const newHeaders = new Headers(response.headers);
      Object.entries(finalHeaders).forEach(([key, value]) => {
        newHeaders.set(key, value);
      });

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders,
      });
    } catch (error) {
      console.error('[API] Handler error:', error);
      
      const errorMessage = error instanceof Error ? error.message : 'Internal server error';
      
      return NextResponse.json(
        { error: errorMessage },
        { 
          status: 500, 
          headers: addTimingHeaders({ ...headers, ...CACHE_HEADERS.noCache }, timing) 
        }
      );
    }
  };
}

// ============================================================================
// Batch Request Handler
// ============================================================================

export interface BatchRequest {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
}

export interface BatchResponse {
  id: string;
  status: number;
  data?: unknown;
  error?: string;
}

/**
 * Handle batch API requests
 * 
 * Reduces network round-trips for clients making multiple requests
 * 
 * Usage:
 * POST /api/batch
 * Body: { requests: [{ id: '1', method: 'GET', path: '/api/videos/123' }, ...] }
 */
export async function handleBatchRequest(
  requests: BatchRequest[],
  baseUrl: string
): Promise<BatchResponse[]> {
  const results = await Promise.allSettled(
    requests.map(async (req) => {
      const url = new URL(req.path, baseUrl);
      const response = await fetch(url.toString(), {
        method: req.method,
        headers: { 'Content-Type': 'application/json' },
        body: req.body ? JSON.stringify(req.body) : undefined,
      });
      
      const data = await response.json().catch(() => null);
      
      return {
        id: req.id,
        status: response.status,
        data,
      };
    })
  );

  return results.map((result, index) => {
    if (result.status === 'fulfilled') {
      return result.value;
    }
    return {
      id: requests[index].id,
      status: 500,
      error: result.reason?.message || 'Request failed',
    };
  });
}

// ============================================================================
// Response Helpers
// ============================================================================

/**
 * Create a JSON response with timing headers
 */
export function jsonResponse<T>(
  data: T,
  timing: RequestTiming,
  options: {
    status?: number;
    cache?: keyof typeof CACHE_HEADERS;
    headers?: Record<string, string>;
  } = {}
): NextResponse {
  const { status = 200, cache = 'noCache', headers = {} } = options;
  
  const finalHeaders = addTimingHeaders(
    { ...PERFORMANCE_HEADERS, ...CACHE_HEADERS[cache], ...headers },
    timing
  );

  return NextResponse.json(data, { status, headers: finalHeaders });
}

/**
 * Create an error response
 */
export function errorResponse(
  message: string,
  status: number,
  timing: RequestTiming
): NextResponse {
  return jsonResponse(
    { error: message },
    timing,
    { status, cache: 'noCache' }
  );
}

export default withPerformance;
