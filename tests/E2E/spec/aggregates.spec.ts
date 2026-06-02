import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Database Custom Aggregates (HCA, HBA, HDA)', () => {

  test.beforeAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    // Log in
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Clean up aggregate from previous potentially aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('DROP AGGREGATE IF EXISTS complex_sum(box) CASCADE;');
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    // Log in
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Clean up
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('DROP AGGREGATE IF EXISTS complex_sum(box) CASCADE;');
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Aggregates E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HCA01 - Create Aggregate
  test('HCA01 - Create custom aggregate', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');

    // Create custom aggregate using modern syntax
    const createSql = "CREATE AGGREGATE complex_sum(box) (sfunc = box_intersect, stype = box, initcond = '(0,0)');";
    await page.locator('textarea[name="query"]').fill(createSql);
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
  });

  // HBA01 - Browse Aggregates
  test('HBA01 - Browse aggregates list', async ({ page }) => {
    await page.goto('/aggregates.php?server=localhost:5432:allow&database=postgres&schema=public&subject=schema');

    // Verify custom aggregate is listed
    await expect(page.locator('body')).toContainText('complex_sum');
  });

  // HDA01 - Drop Aggregate
  test('HDA01 - Drop custom aggregate', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');

    await page.locator('textarea[name="query"]').fill('DROP AGGREGATE complex_sum(box);');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
  });
});
