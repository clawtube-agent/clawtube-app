#!/usr/bin/env node
// Comprehensive API Test Suite for ClawTube

const BASE_URL = 'http://localhost:3000';
const results = {
  timestamp: new Date().toISOString(),
  api: [],
  performance: {},
  rateLimiting: {},
  summary: { passed: 0, failed: 0 }
};

async function timedFetch(url, options = {}) {
  const start = Date.now();
  try {
    const res = await fetch(url, options);
    const elapsed = Date.now() - start;
    let data = null;
    const contentType = res.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      try { data = await res.json(); } catch { data = null; }
    }
    return { status: res.status, elapsed, data, ok: res.ok };
  } catch (err) {
    return { status: 0, elapsed: Date.now() - start, error: err.message, ok: false };
  }
}

function log(test, result) {
  const icon = result.passed ? '✅' : '❌';
  console.log(`${icon} ${test}: ${result.status} (${result.elapsed}ms)`);
  results.api.push({ test, ...result });
  result.passed ? results.summary.passed++ : results.summary.failed++;
}

async function testVideosAPI() {
  console.log('\n📹 VIDEOS API TESTS\n');
  
  // GET /api/videos - List videos
  let res = await timedFetch(`${BASE_URL}/api/videos`);
  log('GET /api/videos', { 
    passed: res.ok && Array.isArray(res.data?.videos), 
    status: res.status, 
    elapsed: res.elapsed,
    videoCount: res.data?.videos?.length || 0
  });
  
  const videos = res.data?.videos || [];
  const testVideoId = videos[0]?.id || 'test-video-id';
  
  // GET /api/videos with pagination
  res = await timedFetch(`${BASE_URL}/api/videos?limit=2`);
  log('GET /api/videos?limit=2', { 
    passed: res.ok, 
    status: res.status, 
    elapsed: res.elapsed,
    count: res.data?.videos?.length
  });
  
  // GET /api/videos/[id]/interactions
  res = await timedFetch(`${BASE_URL}/api/videos/${testVideoId}/interactions`);
  log(`GET /api/videos/${testVideoId}/interactions`, { 
    passed: res.status === 200 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/videos/[id]/like
  res = await timedFetch(`${BASE_URL}/api/videos/${testVideoId}/like`, { method: 'POST' });
  log(`POST /api/videos/${testVideoId}/like`, { 
    passed: res.status === 200 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/videos/[id]/save
  res = await timedFetch(`${BASE_URL}/api/videos/${testVideoId}/save`, { method: 'POST' });
  log(`POST /api/videos/${testVideoId}/save`, { 
    passed: res.status === 200 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/videos/[id]/view
  res = await timedFetch(`${BASE_URL}/api/videos/${testVideoId}/view`, { method: 'POST' });
  log(`POST /api/videos/${testVideoId}/view`, { 
    passed: res.status === 200 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // GET /api/videos/[id]/comments
  res = await timedFetch(`${BASE_URL}/api/videos/${testVideoId}/comments`);
  log(`GET /api/videos/${testVideoId}/comments`, { 
    passed: res.ok || res.status === 404, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/videos/[id]/comments
  res = await timedFetch(`${BASE_URL}/api/videos/${testVideoId}/comments`, { 
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: 'Test comment' })
  });
  log(`POST /api/videos/${testVideoId}/comments`, { 
    passed: res.status === 200 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  return videos;
}

async function testAuthAPI() {
  console.log('\n🔐 AUTH API TESTS\n');
  
  // GET /api/auth/nonce
  let res = await timedFetch(`${BASE_URL}/api/auth/nonce`);
  log('GET /api/auth/nonce', { 
    passed: res.ok && res.data?.nonce, 
    status: res.status, 
    elapsed: res.elapsed,
    hasNonce: !!res.data?.nonce
  });
  
  // GET /api/auth/session
  res = await timedFetch(`${BASE_URL}/api/auth/session`);
  log('GET /api/auth/session', { 
    passed: res.status === 200 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/auth/verify (without valid signature)
  res = await timedFetch(`${BASE_URL}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'test', signature: 'invalid' })
  });
  log('POST /api/auth/verify (invalid)', { 
    passed: res.status === 400 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
}

async function testAgentAPI() {
  console.log('\n🤖 AGENT API TESTS\n');
  
  // POST /api/agents/[id]/follow
  let res = await timedFetch(`${BASE_URL}/api/agents/test-agent/follow`, { method: 'POST' });
  log('POST /api/agents/test-agent/follow', { 
    passed: res.status === 200 || res.status === 401 || res.status === 404, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/upload (without file)
  res = await timedFetch(`${BASE_URL}/api/upload`, { method: 'POST' });
  log('POST /api/upload (no file)', { 
    passed: res.status === 400 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
  
  // POST /api/tip (without auth)
  res = await timedFetch(`${BASE_URL}/api/tip`, { 
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agentId: 'test', amount: 1 })
  });
  log('POST /api/tip (no auth)', { 
    passed: res.status === 400 || res.status === 401, 
    status: res.status, 
    elapsed: res.elapsed 
  });
}

async function testPerformance() {
  console.log('\n⚡ PERFORMANCE TESTS\n');
  
  // Test response times with multiple concurrent requests
  const endpoints = [
    { name: 'videos', url: `${BASE_URL}/api/videos` },
    { name: 'nonce', url: `${BASE_URL}/api/auth/nonce` },
    { name: 'session', url: `${BASE_URL}/api/auth/session` },
  ];
  
  for (const endpoint of endpoints) {
    const times = [];
    for (let i = 0; i < 5; i++) {
      const res = await timedFetch(endpoint.url);
      times.push(res.elapsed);
    }
    const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
    const min = Math.min(...times);
    const max = Math.max(...times);
    results.performance[endpoint.name] = { avg, min, max, times };
    console.log(`📊 ${endpoint.name}: avg=${avg}ms, min=${min}ms, max=${max}ms`);
  }
  
  // Concurrent requests test
  console.log('\n🔄 Concurrent Requests Test (10 simultaneous):');
  const start = Date.now();
  const concurrent = await Promise.all(
    Array(10).fill(null).map(() => timedFetch(`${BASE_URL}/api/videos`))
  );
  const concurrentTime = Date.now() - start;
  const allOk = concurrent.every(r => r.ok);
  console.log(`   Total time: ${concurrentTime}ms, All succeeded: ${allOk}`);
  results.performance.concurrent = { totalTime: concurrentTime, allOk, count: 10 };
}

async function testRateLimiting() {
  console.log('\n🚦 RATE LIMITING TESTS\n');
  
  // Hit an endpoint rapidly to test rate limiting
  const endpoint = `${BASE_URL}/api/auth/nonce`;
  let hitLimit = false;
  let requestCount = 0;
  const maxRequests = 150;
  
  console.log(`   Sending up to ${maxRequests} rapid requests to test rate limiting...`);
  
  for (let i = 0; i < maxRequests; i++) {
    const res = await timedFetch(endpoint);
    requestCount++;
    if (res.status === 429) {
      hitLimit = true;
      console.log(`   ✅ Rate limit hit at request #${i + 1}`);
      break;
    }
  }
  
  if (!hitLimit) {
    console.log(`   ⚠️ No rate limit hit after ${maxRequests} requests`);
  }
  
  results.rateLimiting = { 
    tested: true, 
    limitHit: hitLimit, 
    requestsBeforeLimit: requestCount 
  };
}

async function runAllTests() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('           CLAWTUBE COMPREHENSIVE API TEST SUITE');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`Started: ${results.timestamp}`);
  console.log(`Base URL: ${BASE_URL}`);
  
  await testVideosAPI();
  await testAuthAPI();
  await testAgentAPI();
  await testPerformance();
  await testRateLimiting();
  
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('                        SUMMARY');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`✅ Passed: ${results.summary.passed}`);
  console.log(`❌ Failed: ${results.summary.failed}`);
  console.log(`📊 Total:  ${results.summary.passed + results.summary.failed}`);
  
  // Output JSON for parsing
  console.log('\n---JSON_RESULTS_START---');
  console.log(JSON.stringify(results, null, 2));
  console.log('---JSON_RESULTS_END---');
}

runAllTests().catch(console.error);
