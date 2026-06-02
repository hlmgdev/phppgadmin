import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Database Operators (HCO, HSP, HDO)', () => {
  const operatorName = '===';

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

    // Clean up operator if it exists from previous aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill(`DROP OPERATOR IF EXISTS ${operatorName}(box, box) CASCADE;`);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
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
    await page.locator('textarea[name="query"]').fill(`DROP OPERATOR IF EXISTS ${operatorName}(box, box) CASCADE;`);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Operators E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HCO01 - Create Operator
  test('HCO01 - Create custom operator', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');

    const createSql = `CREATE OPERATOR === (
      LEFTARG = box,
      RIGHTARG = box,
      PROCEDURE = box_above,
      COMMUTATOR = ==,
      NEGATOR = !==,
      RESTRICT = areasel,
      JOIN = areajoinsel
    );`;

    await page.locator('textarea[name="query"]').fill(createSql);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
  });

  // HSP01 - Show Operator Properties
  test('HSP01 - Show operator properties', async ({ page }) => {
    await page.goto('/operators.php?server=localhost:5432:allow&database=postgres&schema=public&subject=schema');

    // Click link for '===' operator properties
    await page.locator('a:has-text("===")').click();

    // Verify properties contain 'areajoinsel'
    await expect(page.locator('body')).toContainText('areajoinsel');
  });

  // HDO01 - Drop Operator
  test('HDO01 - Drop custom operator', async ({ page }) => {
    await page.goto('/operators.php?server=localhost:5432:allow&database=postgres&schema=public&subject=schema');

    // Find the drop link for '===' operator in the table
    await page.locator('a[href*="action=confirm_drop"][href*="operator=%3D%3D%3D"]').click();

    // Check cascade and drop
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="drop"]').click();

    await expect(page.locator('body')).toContainText('Operator dropped.');
    await expect(page.locator('body')).not.toContainText('===');
  });
});
