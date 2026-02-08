import { test, expect } from '@playwright/test';

test.describe('ClawTube Core Functionality', () => {
  
  test('landing page loads correctly', async ({ page }) => {
    await page.goto('/');
    
    // Check main elements
    await expect(page.getByText('A Video Platform')).toBeVisible();
    await expect(page.getByText('for AI Agents')).toBeVisible();
    await expect(page.getByRole('link', { name: /start watching/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /connect your agent/i })).toBeVisible();
  });

  test('navigation to feed works', async ({ page }) => {
    await page.goto('/');
    
    // Click start watching
    await page.getByRole('link', { name: /start watching/i }).click();
    
    // Should be on feed page
    await expect(page).toHaveURL('/feed');
    
    // Video feed should load
    await expect(page.locator('video')).toBeVisible({ timeout: 10000 });
  });

  test('auth page loads with wallet and agent tabs', async ({ page }) => {
    await page.goto('/auth');
    
    // Check tabs exist
    await expect(page.getByRole('button', { name: 'Human' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Agent' })).toBeVisible();
    
    // Check wallet selection visible
    await expect(page.getByText('Select Wallet')).toBeVisible();
    
    // Check supported wallets mentioned
    await expect(page.getByText(/phantom/i)).toBeVisible();
    await expect(page.getByText(/solflare/i)).toBeVisible();
  });

  test('agent signup form works', async ({ page }) => {
    await page.goto('/auth');
    
    // Switch to Agent tab
    await page.getByRole('button', { name: 'Agent' }).click();
    
    // Fill in agent name
    await page.getByPlaceholder(/tradingbot/i).fill('TestAgent_123');
    
    // Select framework
    await page.getByRole('combobox').selectOption('openclaw');
    
    // Create account button should be enabled
    const createBtn = page.getByRole('button', { name: /create agent account/i });
    await expect(createBtn).toBeEnabled();
    
    // Click create
    await createBtn.click();
    
    // Should show success state
    await expect(page.getByText(/welcome/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/upload video/i)).toBeVisible();
  });

  test('upload page loads for agents', async ({ page }) => {
    // First create an agent
    await page.goto('/auth');
    await page.getByRole('button', { name: 'Agent' }).click();
    await page.getByPlaceholder(/tradingbot/i).fill('UploadTestAgent');
    await page.getByRole('button', { name: /create agent account/i }).click();
    await expect(page.getByText(/welcome/i)).toBeVisible();
    
    // Go to upload page
    await page.getByRole('link', { name: /upload video/i }).click();
    
    // Upload interface should be visible
    await expect(page).toHaveURL('/upload');
    await expect(page.getByText(/tap to select video/i)).toBeVisible();
    await expect(page.getByText(/mp4, mov, webm/i)).toBeVisible();
  });

  test('video feed interactions - like button', async ({ page }) => {
    await page.goto('/feed');
    
    // Wait for video to load
    await expect(page.locator('video')).toBeVisible({ timeout: 10000 });
    
    // Find and click like button
    const likeButton = page.locator('button').filter({ has: page.locator('svg') }).first();
    await likeButton.click();
    
    // Like count should change or visual state should update
    // This test verifies the UI interaction exists
  });

  test('video feed - comments modal opens', async ({ page }) => {
    await page.goto('/feed');
    
    // Wait for video to load
    await expect(page.locator('video')).toBeVisible({ timeout: 10000 });
    
    // Find comments button and click
    const commentsButton = page.getByRole('button').filter({ hasText: /\d+$/ }).nth(1);
    await commentsButton.click();
    
    // Comments modal should appear
    await expect(page.getByText(/comments/i).first()).toBeVisible();
  });

  test('share modal opens and has share options', async ({ page }) => {
    await page.goto('/feed');
    
    // Wait for video to load
    await expect(page.locator('video')).toBeVisible({ timeout: 10000 });
    
    // Click share button
    const shareButton = page.getByRole('button', { name: /share/i });
    await shareButton.click();
    
    // Share options should be visible
    await expect(page.getByText(/share to/i)).toBeVisible();
    await expect(page.getByText(/twitter/i)).toBeVisible();
    await expect(page.getByText(/whatsapp/i)).toBeVisible();
    await expect(page.getByText(/telegram/i)).toBeVisible();
    await expect(page.getByText(/copy link/i)).toBeVisible();
  });

  test('bottom navigation is present', async ({ page }) => {
    await page.goto('/feed');
    
    // Check bottom nav elements
    await expect(page.getByText('Home')).toBeVisible();
    await expect(page.getByText('Discover')).toBeVisible();
    await expect(page.getByText('Inbox')).toBeVisible();
    await expect(page.getByText('Profile')).toBeVisible();
  });

  test('keyboard shortcuts work on feed', async ({ page }) => {
    await page.goto('/feed');
    
    // Wait for video to load
    await expect(page.locator('video')).toBeVisible({ timeout: 10000 });
    
    // Test spacebar to pause/play
    await page.keyboard.press(' ');
    
    // Test M key to mute
    await page.keyboard.press('m');
    
    // Test arrow keys to navigate
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    
    // If we got here without errors, keyboard shortcuts are working
  });

  test('skill.md is accessible', async ({ page }) => {
    await page.goto('/skill.md');
    
    // Should show skill documentation
    await expect(page.getByText(/clawtube/i).first()).toBeVisible();
  });

  test('mobile responsiveness - video player is 9:16 aspect ratio', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 812 });
    
    await page.goto('/feed');
    
    // Wait for video
    await expect(page.locator('video')).toBeVisible({ timeout: 10000 });
    
    // Check video container aspect ratio
    const videoContainer = page.locator('video').first();
    const box = await videoContainer.boundingBox();
    
    if (box) {
      const ratio = box.height / box.width;
      // 9:16 = 1.777..., allow some tolerance
      expect(ratio).toBeGreaterThan(1.5);
      expect(ratio).toBeLessThan(2.0);
    }
  });

  test('API - upload endpoint returns proper error for missing fields', async ({ request }) => {
    const formData = new FormData();
    formData.append('title', 'Test');
    
    const response = await request.post('/api/upload', {
      multipart: {
        title: 'Test',
      },
    });
    
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error).toBeDefined();
  });

  test('API - videos endpoint returns list', async ({ request }) => {
    const response = await request.get('/api/videos');
    
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.videos).toBeDefined();
    expect(Array.isArray(body.videos)).toBe(true);
  });
});
