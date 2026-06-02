import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Database Schema Basic Management (DCS, DAS, DDS)', () => {
  const schemaName = 'testSchemaName';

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

    // Clean up schema if it exists from previous aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill(`DROP SCHEMA IF EXISTS ${schemaName} CASCADE;`);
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
    await page.locator('textarea[name="query"]').fill(`DROP SCHEMA IF EXISTS ${schemaName} CASCADE;`);
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Schema Basic E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DCS001 - Create schema
  test('DCS001 - Create basic schema', async ({ page }) => {
    await page.goto('/schemas.php?server=localhost:5432:allow&database=postgres&action=create');

    const username = process.env.DB_SUPER_USER || 'postgres';
    await page.locator('input[name="formName"]').fill(schemaName);
    await page.locator('select[name="formAuth"]').selectOption(username);
    await page.locator('textarea[name="formComment"]').fill('Comment of test schema.');

    // Submit
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Schema created.');
    await expect(page.locator('body')).toContainText(schemaName);
  });

  // DAS001 - Alter schema
  test('DAS001 - Alter basic schema', async ({ page }) => {
    await page.goto(`/schemas.php?server=localhost:5432:allow&action=alter&database=postgres&schema=${schemaName}`);

    await page.locator('textarea[name="comment"]').fill('The comment has been changed.');

    // Submit
    await page.locator('input[type="submit"][name="alter"]').click();
    await expect(page.locator('body')).toContainText('Schema altered.');
  });

  // DDS001 - Drop schema
  test('DDS001 - Drop basic schema', async ({ page }) => {
    await page.goto(`/schemas.php?server=localhost:5432:allow&action=drop&database=postgres&schema=${schemaName}`);

    // Check cascade and drop
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="drop"]').click();

    await expect(page.locator('body')).toContainText('Schema dropped.');
    await expect(page.locator('body')).not.toContainText(schemaName);
  });
});
