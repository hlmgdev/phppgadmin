import { test, expect } from '@playwright/test';

test.describe('Database Help (DCD)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Help E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DCD001 - Browse Help Pages List
  test('DCD001 - Browse help pages', async ({ page }) => {
    await page.goto('/help.php?server=localhost:5432:allow&action=browse');

    // Assert headers are present
    await expect(page.locator('body')).toContainText('Help page browser');
    await expect(page.locator('body')).toContainText('Select a help page');

    // Assert that various help page links are listed (e.g. pg.schema, pg.column)
    await expect(page.locator('body')).toContainText('pg.schema');
    await expect(page.locator('body')).toContainText('pg.column');
  });

  // DCD002 - Show help with invalid page fallback
  test('DCD002 - Show help with invalid page fallback', async ({ page }) => {
    await page.goto('/help.php?server=localhost:5432:allow');

    // Assert fallback/invalid error and help browser is rendered
    await expect(page.locator('body')).toContainText('Invalid help page.');
    await expect(page.locator('body')).toContainText('Help page browser');
    await expect(page.locator('body')).toContainText('Select a help page');
  });
});
