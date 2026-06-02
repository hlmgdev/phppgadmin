import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Users & Roles Management (SCU, SLU, SAU, SDU)', () => {
  const superUserName = 'superuser_test';
  const powerUserName = 'poweruser_test';

  test.beforeAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    // Log in to server
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Run custom SQL to drop test users if they exist from prior aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    const sql = `DROP ROLE IF EXISTS ${superUserName}; DROP ROLE IF EXISTS ${powerUserName};`;
    await page.locator('textarea[name="query"]').fill(sql);
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    // Log in to server
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Clean up test users
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    const sql = `DROP ROLE IF EXISTS ${superUserName}; DROP ROLE IF EXISTS ${powerUserName};`;
    await page.locator('textarea[name="query"]').fill(sql);
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Users & Roles E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // SCU01 - Create superuser
  test('SCU01 - Create superuser', async ({ page }) => {
    await page.goto('/users.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create user' }).click();

    await page.locator('input[name="formUsername"]').fill(superUserName);
    await page.locator('input[name="formPassword"]').fill('123456');
    await page.locator('input[name="formConfirm"]').fill('123456');
    await page.locator('input[name="formSuper"]').check();
    await page.locator('input[name="formCreateDB"]').check();

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('User created.');
    await expect(page.locator('body')).toContainText(superUserName);
  });

  // SCU02 - Create poweruser
  test('SCU02 - Create poweruser', async ({ page }) => {
    await page.goto('/users.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create user' }).click();

    await page.locator('input[name="formUsername"]').fill(powerUserName);
    await page.locator('input[name="formPassword"]').fill('123456');
    await page.locator('input[name="formConfirm"]').fill('123456');
    await page.locator('input[name="formSuper"]').uncheck();
    await page.locator('input[name="formCreateDB"]').check();

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('User created.');
    await expect(page.locator('body')).toContainText(powerUserName);
  });

  // SLU01 - List all the users
  test('SLU01 - List all the users', async ({ page }) => {
    await page.goto('/users.php?server=localhost:5432:allow');
    
    // Assert currently logged in superuser is in list
    const username = process.env.DB_SUPER_USER || 'postgres';
    await expect(page.locator('body')).toContainText(username);
    
    // Assert newly created test users are in list
    await expect(page.locator('body')).toContainText(superUserName);
    await expect(page.locator('body')).toContainText(powerUserName);
  });

  // SAU01 - Alter existing user's properties
  test('SAU01 - Alter existing user properties', async ({ page }) => {
    await page.goto(`/users.php?server=localhost:5432:allow&action=edit&username=${superUserName}`);

    await page.locator('input[name="formPassword"]').fill('56789');
    await page.locator('input[name="formConfirm"]').fill('56789');
    await page.locator('input[name="formSuper"]').check();
    await page.locator('input[name="formCreateDB"]').uncheck(); // Change CreateDB to false

    await page.locator('input[name="alter"]').click();
    await expect(page.locator('body')).toContainText('User updated.');
  });

  // SDU01 - Drop existing user (superuser_test)
  test('SDU01 - Drop existing user', async ({ page }) => {
    await page.goto(`/users.php?server=localhost:5432:allow&action=confirm_drop&username=${superUserName}`);
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('User dropped.');
    await expect(page.locator('body')).not.toContainText(superUserName);
  });

  // SDU02 - Drop existing user when that user is logged in
  test('SDU02 - Drop existing user when the user is logged in', async ({ browser }) => {
    // 1. Create a second browser context and login as powerUserName
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page2.locator('input[name="loginUsername"]').fill(powerUserName);
    await page2.locator('input[id="loginPassword"]').fill('123456');
    await page2.locator('input[name="loginSubmit"]').click();

    // Confirm that the second context was logged in successfully
    await expect(page2.locator('body')).not.toContainText('Login failed');

    // 2. Using the first/default page context (logged in as main superuser), drop powerUserName
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();
    // Log in superuser
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';
    await page1.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page1.locator('input[name="loginUsername"]').fill(username);
    await page1.locator('input[id="loginPassword"]').fill(password);
    await page1.locator('input[name="loginSubmit"]').click();

    await page1.goto(`http://localhost:8080/users.php?server=localhost:5432:allow&action=confirm_drop&username=${powerUserName}`);
    await page1.locator('input[name="drop"]').click();
    await expect(page1.locator('body')).toContainText('User dropped.');

    // 3. Go back to second context and try to perform an action (navigate to create database page).
    // The session should be invalidated or actions should fail due to role being dropped
    await page2.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    
    // Attempting to do database actions now should result in Login failed since user was deleted
    const createDbLink = page2.getByRole('link', { name: 'Create database' });
    if (await createDbLink.isVisible()) {
      await createDbLink.click();
    }
    await expect(page2.locator('body')).toContainText('Login failed');

    await page1.close();
    await page2.close();
  });

  // SDU03 - Drop self (should be disallowed/fail)
  test('SDU03 - Drop self', async ({ page }) => {
    const username = process.env.DB_SUPER_USER || 'postgres';
    await page.goto(`/users.php?server=localhost:5432:allow&action=confirm_drop&username=${username}`);
    await page.locator('input[name="drop"]').click();

    // Verify it failed to drop self
    await expect(page.locator('body')).toContainText('Failed to drop user.');
    await expect(page.locator('body')).toContainText(username);
  });
});
