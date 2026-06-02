import { test, expect } from '@playwright/test';

test.describe('Database Management (DCD & DDD)', () => {

  test.beforeEach(async ({ page }) => {
    // If no active connected database is configured, skip the transactional database tests
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Database Management E2E tests because connected database is not configured (set RUN_E2E_CONNECTED=true to run)');

    // Log in as super user
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  test('DCD001 - Create default database with LATIN1 encoding', async ({ page }) => {
    // Navigate to databases page
    await page.goto('/all_db.php?server=localhost:5432:allow');

    // Click "Create database" link
    await page.getByRole('link', { name: 'Create database' }).click();

    // Fill formName, formEncoding, formSpc
    await page.locator('input[name="formName"]').fill('spikesource1');
    await page.locator('select[name="formEncoding"]').selectOption('LATIN1');
    
    // Check if tablespace selector is present and select default
    const tablespaceSelect = page.locator('select[name="formSpc"]');
    if (await tablespaceSelect.isVisible()) {
      await tablespaceSelect.selectOption('');
    }

    // Submit
    await page.locator('input[type="submit"]').click();

    // Verify "Database created." message
    await expect(page.locator('body')).toContainText('Database created.');

    // Clean up: drop the created database
    await page.goto('/all_db.php?server=localhost:5432:allow');
    await page.goto('/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=spikesource1');
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('Database dropped.');
  });

  test('DCD002 - Create defined database with UTF8 encoding', async ({ page }) => {
    await page.goto('/all_db.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create database' }).click();

    await page.locator('input[name="formName"]').fill('spikesource2');
    await page.locator('select[name="formEncoding"]').selectOption('UTF8');

    const tablespaceSelect = page.locator('select[name="formSpc"]');
    if (await tablespaceSelect.isVisible()) {
      await tablespaceSelect.selectOption('');
    }

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Database created.');

    // Clean up
    await page.goto('/all_db.php?server=localhost:5432:allow');
    await page.goto('/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=spikesource2');
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('Database dropped.');
  });

  test('DDD001 - Confirm and drop a database', async ({ page }) => {
    // 1. Create database to drop first
    await page.goto('/all_db.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create database' }).click();
    await page.locator('input[name="formName"]').fill('db_to_drop');
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Database created.');

    // 2. Perform confirm drop and drop
    await page.goto('/all_db.php?server=localhost:5432:allow');
    await page.goto('/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=db_to_drop');
    await page.locator('input[name="drop"]').click();

    // Verify "Database dropped." message
    await expect(page.locator('body')).toContainText('Database dropped.');
  });
});
