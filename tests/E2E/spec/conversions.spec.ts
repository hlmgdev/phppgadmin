import { test, expect } from '@playwright/test';

test.describe('Database Conversions (HBC)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Conversions E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HBC01 - Browse Conversions
  test('HBC01 - Browse encoding conversions list', async ({ page }) => {
    // Go to conversions.php directly under database postgres and schema pg_catalog
    await page.goto('/conversions.php?server=localhost:5432:allow&database=postgres&schema=pg_catalog&subject=schema');
    
    // Assert table columns/headers are present
    await expect(page.locator('body')).toContainText('Source encoding');
    await expect(page.locator('body')).toContainText('Target encoding');
  });
});
