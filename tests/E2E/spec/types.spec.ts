import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Database Types (HCT, HTP, HDT)', () => {
  const compositeTypeName = 'compositetype';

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

    // Clean up type if it exists from previous aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill(`DROP TYPE IF EXISTS ${compositeTypeName} CASCADE;`);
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
    await page.locator('textarea[name="query"]').fill(`DROP TYPE IF EXISTS ${compositeTypeName} CASCADE;`);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Types E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HCT02 - Create Composite Type with Validations
  test('HCT02 - Create custom composite type with validation flow', async ({ page }) => {
    await page.goto('/types.php?server=localhost:5432:allow&database=postgres&schema=public&action=create_comp');

    // 1. Submit without name to trigger validation
    await page.locator('input[type="submit"]:not([name="cancel"])').click();
    await expect(page.locator('body')).toContainText('You must give a name for your type.');

    // 2. Fill name but submit without fields count to trigger validation
    await page.locator('input[name="name"]').fill(compositeTypeName);
    await page.locator('input[type="submit"]:not([name="cancel"])').click();
    await expect(page.locator('body')).toContainText('You must specify a valid number of fields.');

    // 3. Fill name and fields count, then advance to stage 2
    await page.locator('input[name="name"]').fill(compositeTypeName);
    await page.locator('input[name="fields"]').fill('2');
    await page.locator('textarea[name="typcomment"]').fill('Create in testcase');
    await page.locator('input[type="submit"]:not([name="cancel"])').click();

    // 4. Submit stage 2 without field names to trigger validation
    await page.locator('input[type="submit"]:not([name="cancel"])').click();
    await expect(page.locator('body')).toContainText('You must specify at least one field.');

    // 5. Fill fields information and submit to create composite type
    await page.locator('input[name="field\\[0\\]"]').fill('firstfield');
    await page.locator('select[name="type\\[0\\]"]').selectOption('bigint');
    await page.locator('input[name="field\\[1\\]"]').fill('secondfield');
    await page.locator('select[name="type\\[1\\]"]').selectOption('bigint');
    await page.locator('input[type="submit"]:not([name="cancel"])').click();

    await expect(page.locator('body')).toContainText('Type created.');
    await expect(page.locator('body')).toContainText(compositeTypeName);
  });

  // HTP01 - Show Type Properties
  test('HTP01 - Show type properties', async ({ page }) => {
    // 1. General built-in type properties check under pg_catalog
    await page.goto('/types.php?server=localhost:5432:allow&database=postgres&schema=pg_catalog&subject=schema');
    await page.locator('a:has-text("integer")').click();
    await expect(page.locator('body')).toContainText('int4');

    // 2. Custom composite type properties check under public
    await page.goto('/types.php?server=localhost:5432:allow&database=postgres&schema=public&subject=schema');
    await page.locator(`a:has-text("${compositeTypeName}")`).click();
    await expect(page.locator('body')).toContainText('firstfield');
  });

  // HDT01 - Drop Custom Type
  test('HDT01 - Drop custom composite type', async ({ page }) => {
    await page.goto('/types.php?server=localhost:5432:allow&database=postgres&schema=public&subject=schema');

    // Click confirm drop link for composite type
    await page.locator(`a[href*="action=confirm_drop"][href*="type=${compositeTypeName}"]`).click();

    // Check cascade and drop
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="drop"]').click();

    await expect(page.locator('body')).toContainText('Type dropped.');
    await expect(page.locator('body')).not.toContainText(compositeTypeName);
  });
});
