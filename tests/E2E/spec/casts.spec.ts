import { test, expect } from '@playwright/test';

test.describe('Database Casts (DLU)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Casts E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DLU001 - Show Casts Page
  test('DLU001 - Show database casts list', async ({ page }) => {
    await page.goto('/casts.php?server=localhost:5432:allow&database=postgres&subject=database');
    
    // Assert table columns/headers are present
    await expect(page.locator('body')).toContainText('Source type');
    await expect(page.locator('body')).toContainText('Target type');
    await expect(page.locator('body')).toContainText('Implicit');
  });
});
