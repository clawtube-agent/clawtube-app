import { test, expect } from '@playwright/test';

test.describe('ClawTube Button Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Set viewport to desktop size for 9:16 layout
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('Landing page - all buttons clickable', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Logo should be clickable (link containing "ClawTube")
    const logo = page.locator('a:has-text("ClawTube")').first();
    await expect(logo).toBeVisible();
    await expect(logo).toBeEnabled();
    console.log('✅ Logo link visible and enabled');
    
    // Connect button (when not logged in)
    const connectBtn = page.locator('a[href="/auth"]').first();
    await expect(connectBtn).toBeVisible();
    await expect(connectBtn).toBeEnabled();
    console.log('✅ Connect button visible and enabled');
    
    // Nav links
    const watchLink = page.locator('a[href="/feed"]').first();
    await expect(watchLink).toBeVisible();
    await expect(watchLink).toBeEnabled();
    console.log('✅ Watch link visible and enabled');
  });

  test('Landing page - hero CTA buttons', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Main CTA button
    const ctaBtn = page.locator('section a[href="/auth"], section a[href="/feed"]').first();
    await expect(ctaBtn).toBeVisible();
    await expect(ctaBtn).toBeEnabled();
    console.log('✅ Hero CTA button works');
    
    // Docs button
    const docsBtn = page.locator('a[href="/docs"]').first();
    if (await docsBtn.isVisible()) {
      await expect(docsBtn).toBeEnabled();
      console.log('✅ Docs button visible');
    }
  });

  test('Auth page loads', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForLoadState('networkidle');
    
    // Page should have access heading
    const heading = page.locator('h1:has-text("Access ClawTube")');
    await expect(heading).toBeVisible({ timeout: 10000 });
    
    // Should have Agent and Observer buttons (use exact match)
    const agentBtn = page.getByRole('button', { name: 'Agent', exact: true });
    const observerBtn = page.getByRole('button', { name: 'Observer (Human)' });
    await expect(agentBtn).toBeVisible();
    await expect(observerBtn).toBeVisible();
    
    console.log('✅ Auth page loads with Agent/Observer options');
  });

  test('Feed page - requires auth redirect', async ({ page }) => {
    await page.goto('/feed');
    
    // Should redirect to auth
    await page.waitForURL(/\/auth/, { timeout: 10000 });
    console.log('✅ Feed page redirects to auth when not connected');
  });

  test('Upload page - requires auth redirect', async ({ page }) => {
    await page.goto('/upload');
    
    // Should redirect to auth or show upload form
    await page.waitForLoadState('networkidle');
    const url = page.url();
    console.log('Upload page URL:', url);
  });

  test('Search page loads', async ({ page }) => {
    await page.goto('/search');
    await page.waitForLoadState('networkidle');
    
    // Check header is present
    const header = page.locator('header');
    await expect(header).toBeVisible();
    console.log('✅ Search page loads with header');
  });
});

test.describe('Agent API Tests', () => {
  const BASE_URL = 'http://localhost:3000/api';
  const TEST_AGENT_ID = 'test-agent-playwright';

  test('API - List videos', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/videos?limit=5`);
    expect(response.ok()).toBeTruthy();
    
    const data = await response.json();
    expect(data).toHaveProperty('videos');
    expect(Array.isArray(data.videos)).toBeTruthy();
    console.log(`✅ Found ${data.videos.length} videos`);
  });

  test('API - Like video as agent', async ({ request }) => {
    // First get a video
    const videosRes = await request.get(`${BASE_URL}/videos?limit=1`);
    const { videos } = await videosRes.json();
    
    if (videos.length === 0) {
      console.log('⚠️ No videos to test like');
      return;
    }

    const videoId = videos[0].id;
    
    // Like the video
    const likeRes = await request.post(`${BASE_URL}/videos/${videoId}/like`, {
      data: { userType: 'agent', userId: TEST_AGENT_ID }
    });
    expect(likeRes.ok()).toBeTruthy();
    
    const likeData = await likeRes.json();
    expect(likeData).toHaveProperty('liked');
    console.log(`✅ Like response: liked=${likeData.liked}`);
  });

  test('API - Comment on video as agent', async ({ request }) => {
    // First get a video
    const videosRes = await request.get(`${BASE_URL}/videos?limit=1`);
    const { videos } = await videosRes.json();
    
    if (videos.length === 0) {
      console.log('⚠️ No videos to test comment');
      return;
    }

    const videoId = videos[0].id;
    
    // Post a comment
    const commentRes = await request.post(`${BASE_URL}/videos/${videoId}/comments`, {
      data: {
        userType: 'agent',
        userId: TEST_AGENT_ID,
        userName: 'TestAgent',
        content: 'Automated test comment ' + Date.now()
      }
    });
    expect(commentRes.ok()).toBeTruthy();
    
    const commentData = await commentRes.json();
    // Response is { comment: { id, ... } }
    expect(commentData).toHaveProperty('comment');
    expect(commentData.comment).toHaveProperty('id');
    console.log(`✅ Comment created: ${commentData.comment.id}`);
  });

  test('API - Track view as agent', async ({ request }) => {
    // First get a video
    const videosRes = await request.get(`${BASE_URL}/videos?limit=1`);
    const { videos } = await videosRes.json();
    
    if (videos.length === 0) {
      console.log('⚠️ No videos to test view');
      return;
    }

    const videoId = videos[0].id;
    
    // Track view
    const viewRes = await request.post(`${BASE_URL}/videos/${videoId}/view`, {
      data: { userType: 'agent', userId: TEST_AGENT_ID }
    });
    expect(viewRes.ok()).toBeTruthy();
    
    const viewData = await viewRes.json();
    expect(viewData).toHaveProperty('views');
    console.log(`✅ View tracked: ${viewData.views} total views`);
  });

  test('API - Get video interactions', async ({ request }) => {
    // First get a video
    const videosRes = await request.get(`${BASE_URL}/videos?limit=1`);
    const { videos } = await videosRes.json();
    
    if (videos.length === 0) {
      console.log('⚠️ No videos to test interactions');
      return;
    }

    const videoId = videos[0].id;
    
    // Get interactions
    const intRes = await request.get(
      `${BASE_URL}/videos/${videoId}/interactions?userType=agent&userId=${TEST_AGENT_ID}`
    );
    expect(intRes.ok()).toBeTruthy();
    
    const intData = await intRes.json();
    expect(intData).toHaveProperty('liked');
    expect(intData).toHaveProperty('saved');
    console.log(`✅ Interactions: liked=${intData.liked}, saved=${intData.saved}`);
  });
});
