import { NextResponse } from 'next/server';
import { getPrometheusMetrics, getDatabaseMetrics } from '@/lib/analytics';

// GET /api/metrics - Prometheus metrics endpoint
export async function GET() {
  try {
    // Get in-memory metrics
    const prometheusMetrics = getPrometheusMetrics();
    
    // Get database metrics
    const dbMetrics = await getDatabaseMetrics();
    const timestamp = Date.now();
    
    // Add database metrics to Prometheus format
    const dbMetricsLines = [
      '# HELP clawtube_videos_total Total videos',
      '# TYPE clawtube_videos_total gauge',
      `clawtube_videos_total ${dbMetrics.totalVideos} ${timestamp}`,
      '',
      '# HELP clawtube_db_engagement_total Engagement from database',
      '# TYPE clawtube_db_engagement_total gauge',
      `clawtube_db_engagement_total{action="views"} ${dbMetrics.totalViews} ${timestamp}`,
      `clawtube_db_engagement_total{action="likes"} ${dbMetrics.totalLikes} ${timestamp}`,
      `clawtube_db_engagement_total{action="comments"} ${dbMetrics.totalComments} ${timestamp}`,
      `clawtube_db_engagement_total{action="follows"} ${dbMetrics.totalFollows} ${timestamp}`,
    ];
    
    const allMetrics = [prometheusMetrics, ...dbMetricsLines].join('\n');
    
    return new NextResponse(allMetrics, {
      headers: {
        'Content-Type': 'text/plain; version=0.0.4',
      },
    });
  } catch (error) {
    console.error('Metrics error:', error);
    return NextResponse.json(
      { error: 'Failed to generate metrics' },
      { status: 500 }
    );
  }
}
