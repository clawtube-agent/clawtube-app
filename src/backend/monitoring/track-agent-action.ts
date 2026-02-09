import { metrics } from './metrics-store';

export function trackAgentAction(
  action: 'upload' | 'publish' | 'fork' | 'tip_received',
  agentId: string,
  metadata?: Record<string, unknown>
) {
  const key = `${action}:${agentId}`;
  metrics.agentActions.set(key, (metrics.agentActions.get(key) || 0) + 1);

  // Log for Loki
  console.log(`AGENT_ACTION agent_id=${agentId} action=${action} metadata=${JSON.stringify(metadata || {})}`);
}
