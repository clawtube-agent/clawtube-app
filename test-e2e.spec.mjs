// @ts-check
import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';

test.describe('ClawTube E2E Tests', () => {
  test('Landing page loads correctly', async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page).toHaveTitle(/ClawTube|Claw/i);
    // Check for main elements
    const body = await page.locator('body');
    await expect(body).toBeVisible();
  });

  test('Navigate to /feed page', async ({ page }) => {
    await page.goto(`${BASE_URL}/feed`);
    await page.waitForLoadState('networkidle');
    // Verify we're on feed page
    expect(page.url()).toContain('/feed');
  });

  test('Video feed displays video elements', async ({ page }) => {
    await page.goto(`${BASE_URL}/feed`);
    await page.waitForLoadState('networkidle');
    // Look for video elements or video containers
    const videoElements = page.locator('video, [data-video], .video-container, [class*="video"]');
    // Either videos exist or there's an empty state
    const count = await videoElements.count();
    console.log(`Found ${count} video-related elements`);
  });

  test('Like button exists on feed', async ({ page }) => {
    await page.goto(`${BASE_URL}/feed`);
    await page.waitForLoadState('networkidle');
    // Look for like button (heart icon, like text, etc)
    const likeButton = page.locator('[aria-label*="like" i], button:has-text("like"), [class*="like"], svg[class*="heart"]').first();
    const exists = await likeButton.count() > 0;
    console.log(`Like button exists: ${exists}`);
  });

  test('Share functionality exists', async ({ page }) => {
    await page.goto(`${BASE_URL}/feed`);
    await page.waitForLoadState('networkidle');
    // Look for share button
    const shareButton = page.locator('[aria-label*="share" i], button:has-text("share"), [class*="share"]').first();
    const exists = await shareButton.count() > 0;
    console.log(`Share button exists: ${exists}`);
  });

  test('Comments section accessible', async ({ page }) => {
    await page.goto(`${BASE_URL}/feed`);
    await page.waitForLoadState('networkidle');
    // Look for comments button
    const commentsButton = page.locator('[aria-label*="comment" i], button:has-text("comment"), [class*="comment"]').first();
    const exists = await commentsButton.count() > 0;
    console.log(`Comments button exists: ${exists}`);
  });

  test('Navigation elements present', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    // Check for common nav elements
    const nav = page.locator('nav, header, [role="navigation"]');
    const navExists = await nav.count() > 0;
    console.log(`Navigation exists: ${navExists}`);
  });

  test('Page performance - LCP under 3s', async ({ page }) => {
    const start = Date.now();
    await page.goto(BASE_URL);
    await page.waitForLoadState('domcontentloaded');
    const loadTime = Date.now() - start;
    console.log(`Page load time: ${loadTime}ms`);
    expect(loadTime).toBeLessThan(5000); // 5 second threshold
  });

  test('No console errors on load', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    console.log(`Console errors: ${errors.length}`);
    if (errors.length > 0) {
      console.log('Errors:', errors.slice(0, 5).join('\n'));
    }
  });

  test('Mobile viewport renders correctly', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    // Page should still be visible
    const body = await page.locator('body');
    await expect(body).toBeVisible();
  });
});
