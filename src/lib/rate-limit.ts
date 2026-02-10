/**
 * Rate Limiting Module
 * 
 * Supports two modes:
 * 1. Redis-based (distributed, production-ready)
 * 2. In-memory fallback (for development or Redis outages)
 * 
 * The module automatically falls back to in-memory if Redis is unavailable.
 * 
 * @module lib/rate-limit
 */

import { checkRateLimitRedis } from './cache';

// ============================================================================
// In-Memory Fallback (for development or Redis outages)
// ============================================================================

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

// Clean up expired entries periodically (every 5 minutes)
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitMap.entries()) {
      if (now > entry.resetTime) {
        rateLimitMap.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}

/**
 * In-memory rate limit check (fallback)
 */
function checkRateLimitInMemory(
  identifier: string,
  options: RateLimitOptions
): { allowed: boolean; remaining: number; resetTime: number } {
  const { windowMs = 60000, maxRequests = 100 } = options;
  const now = Date.now();
  
  const entry = rateLimitMap.get(identifier);
  
  if (!entry || now > entry.resetTime) {
    // New window
    const newEntry: RateLimitEntry = {
      count: 1,
      resetTime: now + windowMs,
    };
    rateLimitMap.set(identifier, newEntry);
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetTime: newEntry.resetTime,
    };
  }
  
  if (entry.count >= maxRequests) {
    // Rate limit exceeded
    return {
      allowed: false,
      remaining: 0,
      resetTime: entry.resetTime,
    };
  }
  
  // Increment count
  entry.count++;
  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetTime: entry.resetTime,
  };
}

// ============================================================================
// Main Rate Limit Interface
// ============================================================================

export interface RateLimitOptions {
  windowMs?: number;      // Time window in milliseconds
  maxRequests?: number;   // Max requests per window
  useRedis?: boolean;     // Force Redis (default: auto-detect)
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
}

/**
 * Check rate limit for an identifier
 * 
 * Uses Redis if available, falls back to in-memory.
 * 
 * @param identifier - Unique key (e.g., "videos:list:192.168.1.1")
 * @param options - Rate limit configuration
 * 
 * @example
 * ```typescript
 * const { allowed, remaining, resetTime } = checkRateLimit(
 *   `videos:list:${ipAddress}`,
 *   { windowMs: 60000, maxRequests: 60 }
 * );
 * 
 * if (!allowed) {
 *   return new Response('Rate limit exceeded', { status: 429 });
 * }
 * ```
 */
export async function checkRateLimitAsync(
  identifier: string,
  options: RateLimitOptions = {}
): Promise<RateLimitResult> {
  const { windowMs = 60000, maxRequests = 100, useRedis = true } = options;
  
  if (useRedis) {
    try {
      const result = await checkRateLimitRedis(
        identifier.split(':')[0] || 'default', // endpoint
        identifier,                              // full key
        maxRequests,
        Math.ceil(windowMs / 1000)              // convert to seconds
      );
      return {
        allowed: result.allowed,
        remaining: result.remaining,
        resetTime: result.resetAt,
      };
    } catch (error) {
      console.warn('[RateLimit] Redis unavailable, using in-memory fallback:', error);
    }
  }
  
  // Fall back to in-memory
  return checkRateLimitInMemory(identifier, options);
}

/**
 * Synchronous rate limit check (in-memory only)
 * 
 * Use this when you need synchronous behavior or don't want Redis dependency.
 * Note: Not distributed - each server instance has its own counts.
 */
export function checkRateLimit(
  identifier: string,
  options: RateLimitOptions = {}
): RateLimitResult {
  return checkRateLimitInMemory(identifier, options);
}

/**
 * Generate rate limit headers for HTTP responses
 */
export function getRateLimitHeaders(
  allowed: boolean,
  remaining: number,
  resetTime: number,
  maxRequests: number
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': maxRequests.toString(),
    'X-RateLimit-Remaining': remaining.toString(),
    'X-RateLimit-Reset': Math.ceil(resetTime / 1000).toString(),
  };
  
  if (!allowed) {
    headers['Retry-After'] = Math.ceil((resetTime - Date.now()) / 1000).toString();
  }
  
  return headers;
}

// ============================================================================
// Pre-configured Rate Limiters
// ============================================================================

/**
 * Pre-configured rate limit settings for common endpoints
 */
export const RATE_LIMITS = {
  // Feed endpoints - generous for browsing
  videosList: { windowMs: 60000, maxRequests: 60 },
  
  // View tracking - high volume expected
  view: { windowMs: 60000, maxRequests: 120 },
  
  // Like/Save - moderate limits
  like: { windowMs: 60000, maxRequests: 60 },
  save: { windowMs: 60000, maxRequests: 60 },
  
  // Interaction checks - frequent but lightweight
  interactions: { windowMs: 60000, maxRequests: 200 },
  
  // Comments - prevent spam
  comment: { windowMs: 60000, maxRequests: 30 },
  
  // Follow - moderate
  follow: { windowMs: 60000, maxRequests: 30 },
  
  // Auth endpoints - strict
  authNonce: { windowMs: 60000, maxRequests: 10 },
  authVerify: { windowMs: 60000, maxRequests: 5 },
  
  // Upload - very strict
  upload: { windowMs: 60000, maxRequests: 5 },
  
  // Tip/Payment - moderate
  tip: { windowMs: 60000, maxRequests: 20 },
} as const;

/**
 * Get IP address from request headers
 */
export function getClientIP(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    headers.get('cf-connecting-ip') ||
    'unknown'
  );
}

/**
 * Create a rate limit key for a request
 */
export function createRateLimitKey(
  endpoint: string,
  identifier: string
): string {
  return `${endpoint}:${identifier}`;
}
