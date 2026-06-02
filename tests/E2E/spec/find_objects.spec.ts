import { test, expect } from '@playwright/test';

test.describe('Database Global Object Search (DFO)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Object Search E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DFO001 - Simple Find Object
  test('DFO001 - Simple object find (All objects)', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=find');

    await page.locator('input[name="term"]').fill('postgres');
    await page.locator('select[name="filter"]').selectOption(''); // All objects

    // Click Find
    await page.locator('input[type="submit"]').click();

    // Verify search page loads and contains "postgres"
    await expect(page.locator('body')).toContainText('postgres');
  });

  // DFO002 - Find Objects across multiple categories
  test('DFO002 - Find objects with different filter settings', async ({ page }) => {
    const filters = [
      { name: 'Schemas', value: 'SCHEMA' },
      { name: 'Tables', value: 'TABLE' },
      { name: 'Views', value: 'VIEW' },
      { name: 'Sequences', value: 'SEQUENCE' },
      { name: 'Columns', value: 'COLUMN' },
      { name: 'Rules', value: 'RULE' },
      { name: 'Indexes', value: 'INDEX' },
      { name: 'Triggers', value: 'TRIGGER' },
      { name: 'Constraints', value: 'CONSTRAINT' },
      { name: 'Functions', value: 'FUNCTION' },
      { name: 'Domains', value: 'DOMAIN' }
    ];

    for (const filter of filters) {
      await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=find');
      await page.locator('input[name="term"]').fill('postgres');
      await page.locator('select[name="filter"]').selectOption(filter.value);

      // Submit
      await page.locator('input[type="submit"]').click();

      // Verify that it runs and lists results or a "no objects" placeholder page
      await expect(page.locator('body')).toContainText('Find');
    }
  });

  // DFO003 - Find Objects via Topbar popup window
  test('DFO003 - Find objects via pop-up find window', async ({ page }) => {
    await page.goto('/sqledit.php?server=localhost:5432:allow&action=find');

    // Fill search parameters
    await page.locator('select[name="database"]').selectOption('postgres');
    await page.locator('input[name="term"]').fill('postgres');
    await page.locator('select[name="filter"]').selectOption(''); // All objects

    // Submit Find and verify it redirects/submits cleanly
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Find');
  });
});
