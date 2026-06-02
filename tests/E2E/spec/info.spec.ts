import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Table Info Performance & Relationships Management (TSI, TSP)', () => {
  const superUser = process.env.DB_SUPER_USER || 'postgres';
  const superPassword = process.env.DB_SUPER_PASSWORD || '';
  const dbName = 'test_info_db';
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

    // Create initial tables: department, student, college_student (inherits student)
    await page.goto(`http://localhost:8080/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=sql`);
    
    const initSql = `
      CREATE TABLE department (
          id integer PRIMARY KEY,
          name character varying
      );

      CREATE TABLE student (
          id integer PRIMARY KEY,
          name character varying,
          birthday date,
          resume text,
          dep_id integer REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT
      );

      CREATE TABLE college_student (
          college_name character varying
      ) INHERITS (student);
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
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Info E2E tests because connected database is not configured');
    
    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');
  });

  // TSI01 - List parent table student info
  test('TSI01 - List parent table student info', async ({ page }) => {
    await page.goto(`http://localhost:8080/info.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=student&subject=table`);
    const bodyText = await page.locator('body').innerText();
    
    // Should display child tables section containing college_student
    expect(bodyText.includes('Child tables') || bodyText.includes('Tabelas filhas')).toBe(true);
    expect(bodyText.includes('college_student')).toBe(true);
  });

  // TSI02 - List children table college_student info
  test('TSI02 - List children table college_student info', async ({ page }) => {
    await page.goto(`http://localhost:8080/info.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=college_student&subject=table`);
    const bodyText = await page.locator('body').innerText();
    
    // Should display parent tables section containing student
    expect(bodyText.includes('Parent tables') || bodyText.includes('Tabelas pais')).toBe(true);
    expect(bodyText.includes('student')).toBe(true);
  });

  // TSI03 - List foreign table department info
  test('TSI03 - List foreign table department info', async ({ page }) => {
    await page.goto(`http://localhost:8080/info.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=department&subject=table`);
    const bodyText = await page.locator('body').innerText();
    
    // Should display referring tables section containing student
    expect(bodyText.includes('Referring tables') || bodyText.includes('Tabelas de referência')).toBe(true);
    expect(bodyText.includes('student')).toBe(true);
  });

  // TSP01 - Show the properties of the foreign key constraint
  test('TSP01 - Show the properties of the foreign key constraint', async ({ page }) => {
    await page.goto(`http://localhost:8080/info.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=department&subject=table`);
    
    // Click the Properties link inside the referring tables table
    const propertiesLink = page.locator('a[href*="constraints.php"][href*="table=student"]').first();
    await propertiesLink.click();
    
    const bodyText = await page.locator('body').innerText();
    // Verify that the foreign key constraint definition is displayed
    expect(bodyText.includes('dep_id')).toBe(true);
    expect(bodyText.includes('department')).toBe(true);
  });
});
