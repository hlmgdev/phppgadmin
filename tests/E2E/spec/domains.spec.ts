import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Database Domain Management (HCD, HAD, HAC, HDC, HDD)', () => {
  const domainName = 'spikedomain';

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

    // Clean up domain if it exists from previous aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill(`DROP DOMAIN IF EXISTS ${domainName} CASCADE;`);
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
    await page.locator('textarea[name="query"]').fill(`DROP DOMAIN IF EXISTS ${domainName} CASCADE;`);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Domains E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HCD01 - Create Domain
  test('HCD01 - Create custom domain', async ({ page }) => {
    await page.goto('/domains.php?server=localhost:5432:allow&database=postgres&schema=public&action=create');

    await page.locator('input[name="domname"]').fill(domainName);
    await page.locator('select[name="domtype"]').selectOption('bigint');
    await page.locator('input[id="domnotnull"]').check();

    // Submit form
    await page.locator('input[type="submit"][value="Create"]').click();
    await expect(page.locator('body')).toContainText('Domain created.');
    await expect(page.locator('body')).toContainText(domainName);
  });

  // HAD01 - Alter Domain
  test('HAD01 - Alter custom domain', async ({ page }) => {
    await page.goto(`/domains.php?server=localhost:5432:allow&database=postgres&schema=public&domain=${domainName}&action=properties`);

    // Click Alter link
    await page.locator('a:has-text("Alter")').click();

    // Alter owner to postgres (the superuser)
    const username = process.env.DB_SUPER_USER || 'postgres';
    await page.locator('select[name="domowner"]').selectOption(username);

    // Submit alter
    await page.locator('input[type="submit"][name="alter"]').click();
    await expect(page.locator('body')).toContainText('Domain altered.');
  });

  // HAC01 - Add check constraint to domain
  test('HAC01 - Add check constraint to domain', async ({ page }) => {
    await page.goto(`/domains.php?server=localhost:5432:allow&database=postgres&schema=public&domain=${domainName}&action=properties`);

    // Click Add check constraint link
    await page.locator('a:has-text("Add check")').click();

    await page.locator('input[name="name"]').fill('newcheck');
    await page.locator('input[name="definition"]').fill('VALUE > 3');

    // Submit check constraint
    await page.locator('input[type="submit"][name="add"]').click();
    await expect(page.locator('body')).toContainText('Check constraint added.');
  });

  // HDC01 - Drop constraint of domain
  test('HDC01 - Drop check constraint of domain', async ({ page }) => {
    await page.goto(`/domains.php?server=localhost:5432:allow&database=postgres&schema=public&domain=${domainName}&action=properties`);

    // Find the drop link for constraint 'newcheck'
    // It's in a table with action name 'confirm_drop_con'
    await page.locator('a[href*="action=confirm_drop_con"][href*="constraint=newcheck"]').click();

    // Check cascade and drop
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="drop"]').click();

    await expect(page.locator('body')).toContainText('Constraint dropped.');
  });

  // HDD01 - Drop domain
  test('HDD01 - Drop custom domain', async ({ page }) => {
    await page.goto(`/domains.php?server=localhost:5432:allow&database=postgres&schema=public`);

    // Find the drop link for domain 'spikedomain'
    await page.locator(`a[href*="action=confirm_drop"][href*="domain=${domainName}"]`).click();

    // Check cascade and drop
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="drop"]').click();

    await expect(page.locator('body')).toContainText('Domain dropped.');
    await expect(page.locator('body')).not.toContainText(domainName);
  });
});
