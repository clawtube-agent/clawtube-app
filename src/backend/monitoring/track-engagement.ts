import { metrics } from './metrics-store';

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
