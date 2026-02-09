// In-memory metrics storage (use Redis in production)
export const metrics = {
  httpRequests: new Map<string, number>(),
  httpRequestDuration: new Map<string, number[]>(),
  engagementActions: new Map<string, number>(),
  userSessions: new Map<string, { type: string; country: string; startTime: number }>(),
  agentActions: new Map<string, number>(),
};

// Helper to get country from IP (simplified - use GeoIP2 in production)
export function getCountryFromIP(ip: string): string {
  const regions: Record<string, string> = {
    '1.0.0.0': 'US', '8.0.0.0': 'US', '12.0.0.0': 'US',
    '2.0.0.0': 'FR', '5.0.0.0': 'DE',
    '27.0.0.0': 'JP', '36.0.0.0': 'CN', '43.0.0.0': 'IN',
    '41.0.0.0': 'ZA',
    '179.0.0.0': 'BR', '181.0.0.0': 'AR',
    '14.0.0.0': 'AU', '49.0.0.0': 'AU',
  };

  const firstOctet = ip.split('.')[0];
  return regions[`${firstOctet}.0.0.0`] || 'Unknown';
}
