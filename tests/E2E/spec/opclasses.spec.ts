import { test, expect } from '@playwright/test';

test.describe('Database Operator Classes (HBC)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Operator Classes E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HBC01 - Browse Operator Classes
  test('HBC01 - Browse operator classes list', async ({ page }) => {
    // Go to opclasses.php under pg_catalog schema
    await page.goto('/opclasses.php?server=localhost:5432:allow&database=postgres&schema=pg_catalog&subject=schema');
    
    // Assert "Access method" header column is present
    await expect(page.locator('body')).toContainText('Access method');
  });
});
