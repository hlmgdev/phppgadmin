import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

test.describe.configure({ mode: 'serial' });

test.describe('TableSpaces Management (SCT, SAT, SPT, SDT)', () => {
  const spcName = 'TestTableSpace';
  const spcPath = 'C:\\pg_tablespace_temp';
  const normalUser = 'ppatests_guest';

  test.beforeAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;

    // 1. Create tablespace physical directory on Windows host
    if (!fs.existsSync(spcPath)) {
      fs.mkdirSync(spcPath);
    }
    // Grant full control permissions to Everyone so Postgres service user can read/write to it
    try {
      execSync(`icacls "${spcPath}" /grant "Everyone:(OI)(CI)F"`, { stdio: 'ignore' });
    } catch (e) {
      // Ignore errors if icacls fails, but usually it works
    }

    const page = await browser.newPage();
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    // Log in to server
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Clean up any stale tablespace if it exists from prior aborted runs
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    const sql = `DROP TABLESPACE IF EXISTS ${spcName};`;
    await page.locator('textarea[name="query"]').fill(sql);
    await page.locator('input[type="submit"]').click();

    // Ensure normalUser role exists for privilege testing
    const sqlRole = `CREATE ROLE ${normalUser} LOGIN PASSWORD 'guest';`;
    await page.locator('textarea[name="query"]').fill(sqlRole);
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

    // Drop tablespace
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    const sql = `DROP TABLESPACE IF EXISTS ${spcName}; DROP ROLE IF EXISTS ${normalUser};`;
    await page.locator('textarea[name="query"]').fill(sql);
    await page.locator('input[type="submit"]').click();
    await page.close();

    // Clean up physical directory
    try {
      if (fs.existsSync(spcPath)) {
        fs.rmdirSync(spcPath);
      }
    } catch (e) {
      // Directory might still be locked or containing database files until postgres completely flushes
    }
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping TableSpaces E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // SCT01 - Create tablespace
  test('SCT01 - Create tablespace', async ({ page }) => {
    await page.goto('/tablespaces.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create tablespace' }).click();

    await page.locator('input[name="formSpcname"]').fill(spcName);
    
    // Set formOwner to superuser to be safe
    const username = process.env.DB_SUPER_USER || 'postgres';
    await page.locator('select[name="formOwner"]').selectOption(username);
    
    await page.locator('input[name="formLoc"]').fill(spcPath);
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Tablespace created.');
    await expect(page.locator('body')).toContainText(spcName);
  });

  // SAT01 - Alter existing tablespace's properties (owner)
  test('SAT01 - Alter existing tablespace properties', async ({ page }) => {
    await page.goto(`/tablespaces.php?server=localhost:5432:allow&action=edit&tablespace=${spcName}`);
    
    await page.locator('select[name="owner"]').selectOption(normalUser);
    await page.locator('input[name="alter"]').click();

    await expect(page.locator('body')).toContainText('Tablespace altered.');
  });

  // SPT01 - Grant privileges for tablespace
  test('SPT01 - Grant privileges for tablespace', async ({ page }) => {
    await page.goto(`/privileges.php?server=localhost:5432:allow&subject=tablespace&tablespace=${spcName}`);
    await page.getByRole('link', { name: 'Grant' }).click();

    await page.locator('select[name="username[]"]').selectOption(normalUser);
    await page.locator('input[name="privilege[CREATE]"]').check();
    await page.locator('input[name="privilege[ALL PRIVILEGES]"]').check();
    await page.locator('input[name="grantoption"]').check();

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Privileges granted.');
    await expect(page.locator('body')).toContainText(normalUser);
  });

  // SPT03 - Grant privilege with no privilege selected (should fail)
  test('SPT03 - Grant privilege with no privilege selected', async ({ page }) => {
    await page.goto(`/privileges.php?server=localhost:5432:allow&subject=tablespace&tablespace=${spcName}`);
    await page.getByRole('link', { name: 'Grant' }).click();

    await page.locator('select[name="username[]"]').selectOption(normalUser);
    // Submit without checking any privileges
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Privileges grant failed.');
  });

  // SPT02 - Revoke privileges for tablespace
  test('SPT02 - Revoke privileges for tablespace', async ({ page }) => {
    await page.goto(`/privileges.php?server=localhost:5432:allow&subject=tablespace&tablespace=${spcName}`);
    await page.getByRole('link', { name: 'Revoke' }).click();

    await page.locator('select[name="username[]"]').selectOption(normalUser);
    await page.locator('input[name="privilege[ALL PRIVILEGES]"]').check();

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Privileges granted.'); // Note: phpPgAdmin shows "Privileges granted." message even after revoking in some configurations
    await expect(page.locator('body')).not.toContainText(normalUser);
  });

  // SPT04 - Revoke privileges with no user selected (should fail)
  test('SPT04 - Revoke privileges with no user selected', async ({ page }) => {
    await page.goto(`/privileges.php?server=localhost:5432:allow&subject=tablespace&tablespace=${spcName}`);
    await page.getByRole('link', { name: 'Revoke' }).click();

    // Submit without selecting any users
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Privileges grant failed.');
  });

  // SDT01 - Drop existing tablespace
  test('SDT01 - Drop existing tablespace', async ({ page }) => {
    await page.goto(`/tablespaces.php?server=localhost:5432:allow&action=confirm_drop&tablespace=${spcName}`);
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Tablespace dropped.');
    await expect(page.locator('body')).not.toContainText(spcName);
  });
});
