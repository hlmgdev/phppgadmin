import { test, expect } from '@playwright/test';

test.describe('Database Runtime Variables (DVA)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Runtime Variables E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DVA001 - Show Database Runtime Variables
  test('DVA001 - Show database runtime variables list', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=variables');
    
    // Assert title or header contains "Variables"
    await expect(page.locator('body')).toContainText('Variables');
    
    // Assert table columns for Name and Setting are present
    await expect(page.locator('body')).toContainText('Name');
    await expect(page.locator('body')).toContainText('Setting');
  });
});
