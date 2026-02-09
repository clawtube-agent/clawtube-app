import { metrics } from './metrics-store';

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
