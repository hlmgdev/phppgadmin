import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Table Triggers Management (TCT, TAT, TDT)', () => {
  const superUser = process.env.DB_SUPER_USER || 'postgres';
  const superPassword = process.env.DB_SUPER_PASSWORD || '';
  const dbName = 'test_triggers_db';
  let dbCreated = false;

  test.beforeAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();

    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');

    // Clean up if database exists
    await page.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    await page.goto(`http://localhost:8080/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=${dbName}`);
    const dropButton = page.locator('input[name="drop"]');
    if (await dropButton.isVisible()) {
      await dropButton.click();
    }

    // Create the test database
    await page.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create database' }).click();
    await page.locator('input[name="formName"]').fill(dbName);
    await page.locator('input[type="submit"]').first().click();
    dbCreated = true;

    // Create initial table and trigger function
    await page.goto(`http://localhost:8080/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=sql`);
    
    const initSql = `
      CREATE TABLE student (
          id integer PRIMARY KEY,
          name character varying
      );

      CREATE FUNCTION log_student_changes() RETURNS trigger AS $$
      BEGIN
          RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `;
    await page.locator('textarea[name="query"]').fill(initSql);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').first().click();
    await expect(page.locator('body')).toContainText('SQL executed');
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED || !dbCreated) return;
    const page = await browser.newPage();

    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();

    // Drop database
    await page.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    await page.goto(`http://localhost:8080/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=${dbName}`);
    await page.locator('input[name="drop"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Triggers E2E tests because connected database is not configured');
    
    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');
  });

  // TCT01 - Add a trigger to the table
  test('TCT01 - Add a trigger to the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/triggers.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public&table=student`);
    
    await page.locator('input[name="formTriggerName"]').fill('insert_stu_trigger');
    await page.locator('select[name="formExecTime"]').selectOption('AFTER');
    await page.locator('select[name="formEvent"]').selectOption('INSERT');
    
    // Select the custom trigger function from the select dropdown
    const funcSelect = page.locator('select[name="formFunction"]');
    await funcSelect.selectOption('log_student_changes');
    
    await page.locator('input[name="formTriggerArgs"]').fill('');
    await page.locator('input[type="submit"]').first().click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Trigger created') || bodyText.includes('criado')).toBe(true);
  });

  // TCT02 - Cancel adding a trigger to the table
  test('TCT02 - Cancel adding a trigger to the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/triggers.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public&table=student`);
    
    await page.locator('input[name="formTriggerName"]').fill('insert_stu_trigger_temp');
    await page.locator('select[name="formExecTime"]').selectOption('AFTER');
    await page.locator('select[name="formEvent"]').selectOption('INSERT');
    
    const funcSelect = page.locator('select[name="formFunction"]');
    await funcSelect.selectOption('log_student_changes');
    
    await page.locator('input[name="cancel"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Trigger created') || bodyText.includes('criado')).toBe(false);
  });

  // TAT02 - Alter a trigger of the table
  test('TAT02 - Alter a trigger of the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/triggers.php?server=localhost:5432:allow&action=confirm_alter&database=${dbName}&schema=public&table=student&trigger=insert_stu_trigger`);
    
    await page.locator('input[name="name"]').fill('changed_trigger');
    await page.locator('input[type="submit"]').first().click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Trigger altered') || bodyText.includes('alterado')).toBe(true);
  });

  // TAT01 - Cancel altering a trigger of the table
  test('TAT01 - Cancel altering a trigger of the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/triggers.php?server=localhost:5432:allow&action=confirm_alter&database=${dbName}&schema=public&table=student&trigger=changed_trigger`);
    
    await page.locator('input[name="name"]').fill('changed_trigger_changed');
    await page.locator('input[name="cancel"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Trigger altered') || bodyText.includes('alterado')).toBe(false);
  });

  // TDT01 - Cancel dropping a trigger from the table
  test('TDT01 - Cancel dropping a trigger from the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/triggers.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&trigger=changed_trigger`);
    
    await page.locator('input[type="submit"][name="no"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Trigger dropped') || bodyText.includes('deletado') || bodyText.includes('eliminado')).toBe(false);
  });

  // TDT02 - Drop a trigger from the table
  test('TDT02 - Drop a trigger from the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/triggers.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&trigger=changed_trigger`);
    
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="yes"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Trigger dropped') || bodyText.includes('deletado') || bodyText.includes('eliminado')).toBe(true);
  });
});
