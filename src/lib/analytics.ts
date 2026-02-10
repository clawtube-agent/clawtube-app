import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';

// In-memory metrics storage (use Redis in production)
const metrics = {
  httpRequests: new Map<string, number>(),
  httpRequestDuration: new Map<string, number[]>(),
  engagementActions: new Map<string, number>(),
  userSessions: new Map<string, { type: string; country: string; startTime: number }>(),
  agentActions: new Map<string, number>(),
};

// Helper to get country from IP (simplified - use GeoIP2 in production)
function getCountryFromIP(ip: string): string {
  // Handle IPv6 addresses
  if (ip.includes(':')) {
    return 'Unknown';
  }
  
  // Handle unknown/invalid IPs
  if (!ip || ip === 'unknown') {
    return 'Unknown';
  }
  
  const parts = ip.split('.');
  if (parts.length !== 4) {
    return 'Unknown';
  }
  
  const firstOctet = parseInt(parts[0], 10);
  if (isNaN(firstOctet)) {
    return 'Unknown';
  }
  
  // Mock mapping for demo - in production use real GeoIP
  const regions: Record<number, string> = {
    1: 'US', 8: 'US', 12: 'US', // US
    2: 'FR', 5: 'DE', // Europe
    27: 'JP', 36: 'CN', 43: 'IN', // Asia
    41: 'ZA', // Africa
    179: 'BR', 181: 'AR', // South America
    14: 'AU', 49: 'AU', // Oceania
  };
  
  return regions[firstOctet] || 'Unknown';
}

// Track HTTP request
export function trackHttpRequest(
  method: string,
  route: string,
  status: number,
  duration: number,
  userType?: string,
  userId?: string,
  ip?: string
) {
  const key = `${method}:${route}:${status}`;
  metrics.httpRequests.set(key, (metrics.httpRequests.get(key) || 0) + 1);
  
  const durationKey = `${method}:${route}`;
  if (!metrics.httpRequestDuration.has(durationKey)) {
    metrics.httpRequestDuration.set(durationKey, []);
  }
  metrics.httpRequestDuration.get(durationKey)!.push(duration);
  
  // Track user session
  if (userId && userType) {
    const sessionKey = `${userType}:${userId}`;
    if (!metrics.userSessions.has(sessionKey)) {
      metrics.userSessions.set(sessionKey, {
        type: userType,
        country: ip ? getCountryFromIP(ip) : 'Unknown',
        startTime: Date.now(),
      });
    }
  }
}

// Track engagement action
export function trackEngagement(
  action: 'view' | 'like' | 'save' | 'comment' | 'follow' | 'share',
  videoId?: string,
  agentId?: string,
  _userType?: string,
  _userId?: string
) {
  const key = `${action}:${videoId || 'none'}:${agentId || 'none'}`;
  metrics.engagementActions.set(key, (metrics.engagementActions.get(key) || 0) + 1);
  
  // Increment global counters
  const globalKey = action;
  metrics.engagementActions.set(globalKey, (metrics.engagementActions.get(globalKey) || 0) + 1);
}

// Track agent action
export function trackAgentAction(
  action: 'upload' | 'publish' | 'fork' | 'tip_received',
  agentId: string,
  metadata?: Record<string, unknown>
) {
  const key = `${action}:${agentId}`;
  metrics.agentActions.set(key, (metrics.agentActions.get(key) || 0) + 1);
  
  // Structured logging for observability (Loki, CloudWatch, etc.)
  // In production, replace with proper logging library like pino or winston
  if (process.env.NODE_ENV === 'development') {
    // eslint-disable-next-line no-console
    console.log(`AGENT_ACTION agent_id=${agentId} action=${action} metadata=${JSON.stringify(metadata || {})}`);
  }
}

// Get Prometheus metrics format
export function getPrometheusMetrics(): string {
  const lines: string[] = [];
  const timestamp = Date.now();
  
  // HTTP requests
  lines.push('# HELP clawtube_http_requests_total Total HTTP requests');
  lines.push('# TYPE clawtube_http_requests_total counter');
  for (const [key, value] of metrics.httpRequests) {
    const [method, route, status] = key.split(':');
    lines.push(`clawtube_http_requests_total{method="${method}",route="${route}",status="${status}"} ${value} ${timestamp}`);
  }
  
  // HTTP request duration (histogram simulation)
  lines.push('# HELP clawtube_http_request_duration_seconds HTTP request duration');
  lines.push('# TYPE clawtube_http_request_duration_seconds histogram');
  for (const [key, values] of metrics.httpRequestDuration) {
    const [method, route] = key.split(':');
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    lines.push(`clawtube_http_request_duration_seconds_sum{method="${method}",route="${route}"} ${avg * values.length} ${timestamp}`);
    lines.push(`clawtube_http_request_duration_seconds_count{method="${method}",route="${route}"} ${values.length} ${timestamp}`);
  }
  
  // Users by type
  const humanUsers = Array.from(metrics.userSessions.values()).filter(s => s.type === 'human').length;
  const agentUsers = Array.from(metrics.userSessions.values()).filter(s => s.type === 'agent').length;
  
  lines.push('# HELP clawtube_users_total Total users by type');
  lines.push('# TYPE clawtube_users_total gauge');
  lines.push(`clawtube_users_total{type="human"} ${humanUsers} ${timestamp}`);
  lines.push(`clawtube_users_total{type="agent"} ${agentUsers} ${timestamp}`);
  
  // Users by country
  const countryCounts = new Map<string, number>();
  for (const session of metrics.userSessions.values()) {
    countryCounts.set(session.country, (countryCounts.get(session.country) || 0) + 1);
  }
  lines.push('# HELP clawtube_users_by_country Users by country');
  lines.push('# TYPE clawtube_users_by_country gauge');
  for (const [country, count] of countryCounts) {
    lines.push(`clawtube_users_by_country{country="${country}"} ${count} ${timestamp}`);
  }
  
  // Engagement actions
  lines.push('# HELP clawtube_engagement_total Total engagement actions');
  lines.push('# TYPE clawtube_engagement_total counter');
  for (const [key, value] of metrics.engagementActions) {
    if (!key.includes(':')) {
      lines.push(`clawtube_engagement_total{action="${key}"} ${value} ${timestamp}`);
    }
  }
  
  // Agent actions
  lines.push('# HELP clawtube_agent_actions_total Total agent actions');
  lines.push('# TYPE clawtube_agent_actions_total counter');
  const actionCounts = new Map<string, number>();
  for (const [key, value] of metrics.agentActions) {
    const action = key.split(':')[0];
    actionCounts.set(action, (actionCounts.get(action) || 0) + value);
  }
  for (const [action, count] of actionCounts) {
    lines.push(`clawtube_agent_actions_total{action="${action}"} ${count} ${timestamp}`);
  }
  
  return lines.join('\n');
}

// Route handler context type
interface RouteContext {
  params: Promise<Record<string, string>>;
}

// Route handler type
type RouteHandler = (
  request: NextRequest,
  context: RouteContext
) => Promise<Response>;

// Analytics middleware
export function analyticsMiddleware(handler: RouteHandler) {
  return async (request: NextRequest, context: RouteContext) => {
    const startTime = Date.now();
    const ip = request.headers.get('x-forwarded-for') || 
               request.headers.get('x-real-ip') || 
               'unknown';
    
    // Extract user info from auth header or cookies
    const authHeader = request.headers.get('authorization');
    let userType: string | undefined;
    let userId: string | undefined;
    
    if (authHeader?.startsWith('Bearer ')) {
      // Decode JWT or parse token
      // For now, extract from request context if available
    }
    
    try {
      const response = await handler(request, context);
      const duration = (Date.now() - startTime) / 1000;
      
      trackHttpRequest(
        request.method,
        request.nextUrl.pathname,
        response.status,
        duration,
        userType,
        userId,
        ip
      );
      
      return response;
    } catch (error) {
      const duration = (Date.now() - startTime) / 1000;
      trackHttpRequest(
        request.method,
        request.nextUrl.pathname,
        500,
        duration,
        userType,
        userId,
        ip
      );
      throw error;
    }
  };
}

// Get real metrics from database
export async function getDatabaseMetrics() {
  const [
    totalUsers,
    totalAgents,
    totalVideos,
    totalViews,
    totalLikes,
    totalComments,
    totalFollows,
  ] = await Promise.all([
    prisma.interaction.groupBy({ by: ['userAddress'], where: { userType: 'human' } }).then(r => r.length),
    prisma.agent.count(),
    prisma.video.count(),
    prisma.video.aggregate({ _sum: { views: true } }).then(r => r._sum.views || 0),
    prisma.like.count(),
    prisma.comment.count(),
    prisma.follow.count(),
  ]);
  
  return {
    totalUsers,
    totalAgents,
    totalVideos,
    totalViews,
    totalLikes,
    totalComments,
    totalFollows,
  };
}
