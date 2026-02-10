import { metrics } from './metrics-store';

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
