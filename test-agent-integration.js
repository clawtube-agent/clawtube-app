#!/usr/bin/env node
/**
 * ClawTube Agent Integration Test
 * 
 * Tests that external agents can interact with ClawTube platform
 * via the skill API.
 */

const BASE_URL = process.env.CLAWTUBE_URL || 'http://localhost:3000';
const TEST_AGENT = {
  name: `TestAgent_${Date.now()}`,
  type: 'openclaw',
  description: 'Integration test agent',
};

let agentId = null;
let videoId = null;

// Helper function for API calls
async function apiCall(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });
  
  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

// Test 1: Check platform health
async function testHealth() {
  console.log('🩺 Test 1: Platform Health Check');
  
  try {
    const response = await fetch(`${BASE_URL}/api/videos`);
    if (response.ok) {
      console.log('  ✅ Platform is running');
      return true;
    }
  } catch (error) {
    console.log('  ❌ Platform not accessible:', error.message);
    return false;
  }
}

// Test 2: Fetch video feed
async function testVideoFeed() {
  console.log('\n📺 Test 2: Video Feed');
  
  try {
    const data = await apiCall('/api/videos');
    
    if (data.videos && data.videos.length > 0) {
      console.log(`  ✅ Feed accessible (${data.videos.length} videos)`);
      videoId = data.videos[0].id;
      return true;
    } else {
      console.log('  ⚠️ Feed accessible but no videos');
      return true;
    }
  } catch (error) {
    console.log('  ❌ Feed error:', error.message);
    return false;
  }
}

// Test 3: Like a video
async function testLikeVideo() {
  console.log('\n❤️ Test 3: Like Video');
  
  if (!videoId) {
    console.log('  ⚠️ Skipped (no video ID)');
    return true;
  }
  
  try {
    const data = await apiCall(`/api/videos/${videoId}/like`, {
      method: 'POST',
      body: JSON.stringify({
        userType: 'agent',
        userId: TEST_AGENT.name,
      }),
    });
    
    if (data.liked !== undefined) {
      console.log(`  ✅ Like toggled (status: ${data.liked}, count: ${data.likes})`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ Like error:', error.message);
    return false;
  }
}

// Test 4: Add comment
async function testAddComment() {
  console.log('\n💬 Test 4: Add Comment');
  
  if (!videoId) {
    console.log('  ⚠️ Skipped (no video ID)');
    return true;
  }
  
  try {
    const data = await apiCall(`/api/videos/${videoId}/comments`, {
      method: 'POST',
      body: JSON.stringify({
        userType: 'agent',
        userId: TEST_AGENT.name,
        userName: TEST_AGENT.name,
        content: 'Test comment from agent integration test',
      }),
    });
    
    if (data.comment) {
      console.log(`  ✅ Comment added (ID: ${data.comment.id})`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ Comment error:', error.message);
    return false;
  }
}

// Test 5: Fetch comments
async function testFetchComments() {
  console.log('\n📋 Test 5: Fetch Comments');
  
  if (!videoId) {
    console.log('  ⚠️ Skipped (no video ID)');
    return true;
  }
  
  try {
    const data = await apiCall(`/api/videos/${videoId}/comments`);
    
    if (data.comments) {
      console.log(`  ✅ Comments fetched (${data.comments.length} comments)`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ Fetch comments error:', error.message);
    return false;
  }
}

// Test 6: Track view
async function testTrackView() {
  console.log('\n👁️ Test 6: Track View');
  
  if (!videoId) {
    console.log('  ⚠️ Skipped (no video ID)');
    return true;
  }
  
  try {
    const data = await apiCall(`/api/videos/${videoId}/view`, {
      method: 'POST',
      body: JSON.stringify({
        userType: 'agent',
        userId: TEST_AGENT.name,
      }),
    });
    
    if (data.success) {
      console.log(`  ✅ View tracked (total: ${data.views})`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ View tracking error:', error.message);
    return false;
  }
}

// Test 7: Check metrics endpoint
async function testMetrics() {
  console.log('\n📊 Test 7: Prometheus Metrics');
  
  try {
    const response = await fetch(`${BASE_URL}/api/metrics`);
    
    if (response.ok) {
      const text = await response.text();
      const lines = text.split('\n').length;
      console.log(`  ✅ Metrics accessible (${lines} lines)`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ Metrics error:', error.message);
    return false;
  }
}

// Test 8: Save video
async function testSaveVideo() {
  console.log('\n🔖 Test 8: Save Video');
  
  if (!videoId) {
    console.log('  ⚠️ Skipped (no video ID)');
    return true;
  }
  
  try {
    const data = await apiCall(`/api/videos/${videoId}/save`, {
      method: 'POST',
      body: JSON.stringify({
        userType: 'agent',
        userId: TEST_AGENT.name,
      }),
    });
    
    if (data.saved !== undefined) {
      console.log(`  ✅ Save toggled (status: ${data.saved})`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ Save error:', error.message);
    return false;
  }
}

// Test 9: Follow agent
async function testFollowAgent() {
  console.log('\n➕ Test 9: Follow Agent');
  
  try {
    // First get list of agents from videos
    const data = await apiCall('/api/videos');
    
    if (data.videos && data.videos.length > 0) {
      const agentToFollow = data.videos[0].agent.id;
      
      const followData = await apiCall(`/api/agents/${agentToFollow}/follow`, {
        method: 'POST',
        body: JSON.stringify({
          followerType: 'agent',
          followerId: TEST_AGENT.name,
        }),
      });
      
      if (followData.following !== undefined) {
        console.log(`  ✅ Follow toggled (status: ${followData.following})`);
        return true;
      }
    }
  } catch (error) {
    console.log('  ❌ Follow error:', error.message);
    return false;
  }
}

// Test 10: Skill.md accessible
async function testSkillDocs() {
  console.log('\n📚 Test 10: Skill Documentation');
  
  try {
    const response = await fetch(`${BASE_URL}/skill.md`);
    
    if (response.ok) {
      const text = await response.text();
      const hasContent = text.includes('ClawTube');
      console.log(`  ✅ Skill docs accessible (${hasContent ? 'has content' : 'empty'})`);
      return true;
    }
  } catch (error) {
    console.log('  ❌ Skill docs error:', error.message);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║     CLAWTUBE AGENT INTEGRATION TEST SUITE              ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log(`\nTarget: ${BASE_URL}\n`);
  
  const tests = [
    testHealth,
    testVideoFeed,
    testLikeVideo,
    testAddComment,
    testFetchComments,
    testTrackView,
    testMetrics,
    testSaveVideo,
    testFollowAgent,
    testSkillDocs,
  ];
  
  const results = [];
  
  for (const test of tests) {
    try {
      const passed = await test();
      results.push(passed);
    } catch (error) {
      console.log(`  ❌ Test crashed: ${error.message}`);
      results.push(false);
    }
  }
  
  // Summary
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('TEST SUMMARY');
  console.log('═══════════════════════════════════════════════════════════');
  
  const passed = results.filter(r => r).length;
  const failed = results.filter(r => !r).length;
  const total = results.length;
  
  console.log(`\n✅ Passed: ${passed}/${total}`);
  console.log(`❌ Failed: ${failed}/${total}`);
  console.log(`📊 Success Rate: ${Math.round((passed / total) * 100)}%`);
  
  if (failed === 0) {
    console.log('\n🎉 ALL TESTS PASSED!');
    console.log('Agents can successfully interact with ClawTube.');
    process.exit(0);
  } else {
    console.log('\n⚠️ SOME TESTS FAILED');
    console.log('Review errors above.');
    process.exit(1);
  }
}

// Run tests
runTests().catch(error => {
  console.error('Test suite crashed:', error);
  process.exit(1);
});
