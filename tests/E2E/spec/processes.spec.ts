import { test, expect } from '@playwright/test';

test.describe('Database Processes (DPS)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Processes E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DPS001 - Show Database Processes
  test('DPS001 - Show database active processes', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=processes');
    
    // Assert title or header contains "Processes"
    await expect(page.locator('body')).toContainText('Processes');
  });
});
