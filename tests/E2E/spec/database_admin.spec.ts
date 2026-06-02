import { test, expect } from '@playwright/test';

test.describe('Database Administration (DAV)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Database Admin E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DAV001 - Vacuum & Analyze with Full
  test('DAV001 - Vacuum database with analyze and full options', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=admin');

    // Click Vacuum button to go to confirmation page
    await page.locator('form:has(input[name="action"][value="confirm_vacuum"]) input[type="submit"]').click();

    // Check Full and Analyze checkboxes
    await page.locator('input[id="vacuum_full"]').check();
    await page.locator('input[id="vacuum_analyze"]').check();

    // Submit Vacuum
    await page.locator('form input[type="submit"][name="vacuum"]').click();

    // Assert success
    await expect(page.locator('body')).toContainText('Vacuum complete.');
  });

  // DCS002 - Vacuum with Freeze
  test('DCS002 - Vacuum database with freeze option', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=admin');

    // Click Vacuum button to go to confirmation page
    await page.locator('form:has(input[name="action"][value="confirm_vacuum"]) input[type="submit"]').click();

    // Check Freeze checkbox
    await page.locator('input[id="vacuum_freeze"]').check();

    // Submit Vacuum
    await page.locator('form input[type="submit"][name="vacuum"]').click();

    // Assert success
    await expect(page.locator('body')).toContainText('Vacuum complete.');
  });

  // DCS003 - Analyze database
  test('DCS003 - Analyze database to update query statistics', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=admin');

    // Click Analyze button to go to confirmation page
    await page.locator('form:has(input[name="action"][value="confirm_analyze"]) input[type="submit"]').click();

    // Submit Analyze
    await page.locator('form input[type="submit"][name="analyze"]').click();

    // Assert success
    await expect(page.locator('body')).toContainText('Analyze complete.');
  });

  // DCS004 - Cluster database
  test('DCS004 - Cluster database tables', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=admin');

    // Click Cluster button to go to confirmation page
    await page.locator('form:has(input[name="action"][value="confirm_cluster"]) input[type="submit"]').click();

    // Submit Cluster
    await page.locator('form input[type="submit"][name="cluster"]').click();

    // Assert success
    await expect(page.locator('body')).toContainText('Cluster complete.');
  });

  // DCS005 - Reindex database
  test('DCS005 - Reindex database schemas and system catalogs', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=admin');

    // Click Reindex button to go to confirmation page
    await page.locator('form:has(input[name="action"][value="confirm_reindex"]) input[type="submit"]').click();

    // Force option check if available
    const forceCheckbox = page.locator('input[id="reindex_force"]');
    if (await forceCheckbox.isVisible()) {
      await forceCheckbox.check();
    }

    // Submit Reindex
    await page.locator('form input[type="submit"][name="reindex"]').click();

    // Assert success
    await expect(page.locator('body')).toContainText('Reindex complete.');
  });
});
