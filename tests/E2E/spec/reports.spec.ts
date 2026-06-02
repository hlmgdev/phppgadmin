import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Reports Plugin Management (SCR, SRR, SER, SDR)', () => {
  const reportName = 'testReport';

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

    // 1. Re-create phppgadmin reports database
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('DROP DATABASE IF EXISTS phppgadmin; CREATE DATABASE phppgadmin;');
    await page.locator('input[type="submit"]').click();

    // 2. Connect to phppgadmin database and create reports table
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=phppgadmin&subject=database&action=sql');
    const tableDdl = `
      CREATE TABLE IF NOT EXISTS ppa_reports (
        report_id SERIAL,
        report_name varchar(255) NOT NULL,
        db_name varchar(255) NOT NULL,
        date_created date DEFAULT NOW() NOT NULL,
        created_by varchar(255) NOT NULL,
        descr text,
        report_sql text NOT NULL,
        paginate boolean NOT NULL,
        PRIMARY KEY (report_id)
      );
      GRANT SELECT,INSERT,UPDATE,DELETE ON ppa_reports TO PUBLIC;
      GRANT SELECT,UPDATE ON ppa_reports_report_id_seq TO PUBLIC;
    `;
    await page.locator('textarea[name="query"]').fill(tableDdl);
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

    // Drop phppgadmin database
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('DROP DATABASE IF EXISTS phppgadmin;');
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Reports Plugin E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // SCR01 - Create report
  test('SCR01 - Create report in Reports plugin', async ({ page }) => {
    await page.goto('/plugin.php?plugin=Report&action=default_action&server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create report' }).click();

    await page.locator('input[name="report_name"]').fill(reportName);
    await page.locator('select[name="db_name"]').selectOption('postgres');
    await page.locator('textarea[name="descr"]').fill('comment');
    await page.locator('textarea[name="report_sql"]').fill('select 1;');
    await page.locator('input[id="paginate"]').check();

    // Submit
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Report created.');
    await expect(page.locator('body')).toContainText(reportName);
  });

  // SRR01 - Run report
  test('SRR01 - Run existing report', async ({ page }) => {
    await page.goto('/plugin.php?plugin=Report&action=default_action&server=localhost:5432:allow');

    // Click Execute for testReport
    await page.locator(`tr:has-text("${reportName}")`).locator('a', { hasText: 'Execute' }).click();

    // Verify it ran successfully (contains query output "1")
    await expect(page.locator('body')).toContainText('1');
  });

  // SER01 - Edit report
  test('SER01 - Edit existing report', async ({ page }) => {
    await page.goto('/plugin.php?plugin=Report&action=default_action&server=localhost:5432:allow');

    // Click report name link to go to properties
    await page.getByRole('link', { name: reportName }).click();

    // Click Edit link
    await page.getByRole('link', { name: 'Edit' }).click();

    await page.locator('textarea[name="descr"]').fill('comment is changed');
    await page.locator('textarea[name="report_sql"]').fill('select 2;');

    // Submit
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Report created.');
  });

  // SDR01 - Drop report
  test('SDR01 - Drop existing report', async ({ page }) => {
    await page.goto('/plugin.php?plugin=Report&action=default_action&server=localhost:5432:allow');

    // Click Drop link for testReport
    await page.locator(`tr:has-text("${reportName}")`).locator('a', { hasText: 'Drop' }).click();

    // Confirm Drop
    await page.locator('input[type="submit"][name="drop"]').click();
    await expect(page.locator('body')).toContainText('Report dropped.');
    await expect(page.locator('body')).not.toContainText(reportName);
  });
});
