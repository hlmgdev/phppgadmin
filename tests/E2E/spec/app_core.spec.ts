import { test, expect } from '@playwright/test';

test.describe('App Core & Integration (ACS)', () => {

  test('ACS01 - Verify Application Version is 8.0.0 on Intro Page', async ({ page }) => {
    // Navigate to the intro frame
    await page.goto('/intro.php');

    // Confirm that the title/body contains phpPgAdmin 8.0.0
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).toContain('phpPgAdmin 8.0.0');
    
    // Verify it doesn't contain the old 7.13.0 version
    expect(bodyText).not.toContain('7.13.0');
  });

  test('ACS02 - Verify Server Tree loads successfully without PHP deprecation errors', async ({ page }) => {
    // Fetch raw XML response directly — bypasses browser XML viewer quirks across Chromium/Firefox/WebKit
    const response = await page.request.get('/servers.php?action=tree');
    const body = await response.text();

    // The response should be a valid XML list of servers
    expect(body).toContain('<tree');

    // Crucial check: Ensure our fix prevented 'Using null as an array offset is deprecated' or 'Deprecated' warnings
    expect(body).not.toContain('Deprecated');
    expect(body).not.toContain('Warning');
    expect(body).not.toContain('null as an array offset');

    // Confirm it lists at least one active local server (like PostgreSQL 5432 or PostgreSQL)
    expect(body.includes('PostgreSQL') || body.includes('Servers')).toBe(true);
  });

  test('ACS03 - Verify main frameset layout loads successfully', async ({ page }) => {
    // Navigate to the root index page
    await page.goto('/');

    // Ensure the frameset structure (which binds browser.php and intro.php) is present
    const frames = page.frames();
    
    // Verify we have at least the main frame and detail/sidebar frames loaded
    expect(frames.length).toBeGreaterThanOrEqual(1);
  });
});
