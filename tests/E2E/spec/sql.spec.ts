import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Ad-hoc SQL Query Execution (DES)', () => {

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

    // Create the test student table and insert initial data
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    const initDdl = `
      DROP TABLE IF EXISTS student;
      CREATE TABLE student (
        id serial,
        name text,
        birthday timestamp,
        descr text,
        PRIMARY KEY (id)
      );
      INSERT INTO student (name, birthday, descr) VALUES ('test1', now(), 'initial student description');
    `;
    await page.locator('textarea[name="query"]').fill(initDdl);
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
    await page.locator('textarea[name="query"]').fill('DROP TABLE IF EXISTS student;');
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping SQL ad-hoc query E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DES001 - Simple SELECT
  test('DES001 - Simple SELECT query execution', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('select id, name from student;');
    await page.locator('input[type="submit"]').click();

    // Assert results contain test1
    await expect(page.locator('body')).toContainText('SQL executed.');
    await expect(page.locator('body')).toContainText('test1');
  });

  // DES002 - Simple INSERT
  test('DES002 - Simple INSERT query execution', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill("insert into student (name, birthday, descr) values ('test2', now(), 'test2 is a student.');");
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
  });

  // DES003 - Simple DELETE
  test('DES003 - Simple DELETE query execution', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill("delete from student where name = 'test2';");
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
  });

  // DES004 - Simple UPDATE
  test('DES004 - Simple UPDATE query execution', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill("update student set birthday = now();");
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
  });

  // DES005 - EXPLAIN
  test('DES005 - Explain SELECT query', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('explain select id from student;');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
    await expect(page.locator('body')).toContainText('Scan');
  });

  // DES006 - EXPLAIN ANALYZE
  test('DES006 - Explain Analyze SELECT query', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    await page.locator('textarea[name="query"]').fill('explain analyze select id from student;');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
    await expect(page.locator('body')).toContainText('Planning time');
  });

  // DES007 - Upload SQL file
  test('DES007 - Upload and execute SQL script file', async ({ page }) => {
    await page.goto('/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');

    // Attach select.sql file
    await page.locator('input[type="file"][name="script"]').setInputFiles('tests/simpletests/data/select.sql');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');
    await expect(page.locator('body')).toContainText('student');
  });

  // DES009 - SELECT via Topbar window
  test('DES009 - Execute SELECT query via sqledit pop-up window', async ({ page }) => {
    await page.goto('/sqledit.php?server=localhost:5432:allow&action=sql');

    await page.locator('select[name="database"]').selectOption('postgres');
    await page.locator('textarea[name="query"]').fill('select * from student;');
    
    // Submit
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
    await expect(page.locator('body')).toContainText('test1');
  });

  // DES010 - Paginate and interactive controls
  test('DES010 - Paginate results and use refresh/expand controls', async ({ page }) => {
    await page.goto('/sqledit.php?server=localhost:5432:allow&action=sql');

    await page.locator('select[name="database"]').selectOption('postgres');
    await page.locator('textarea[name="query"]').fill('select * from student;');
    await page.locator('input[id="paginate"]').check();
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('SQL executed.');

    // Click Expand link
    await page.getByRole('link', { name: 'Expand' }).click();
    await expect(page.locator('body')).toContainText('test1');

    // Click Collapse link
    await page.getByRole('link', { name: 'Collapse' }).click();
    await expect(page.locator('body')).toContainText('test1');

    // Click Refresh link
    await page.getByRole('link', { name: 'Refresh' }).click();
    await expect(page.locator('body')).toContainText('test1');
  });

  // DES012 - Export Query results to XML
  test('DES012 - Export query results to XML format', async ({ page }) => {
    await page.goto('/dataexport.php?server=localhost:5432:allow&query=select+id+from+student%3B&database=postgres');

    await page.locator('select[name="d_format"]').selectOption('xml');
    await page.locator('input[id="output1"]').check(); // show option

    // Export
    await page.locator('input[type="submit"]').click();

    // Verify it exports XML successfully
    const bodyContent = await page.locator('body').innerText();
    expect(bodyContent.includes('<?xml') || bodyContent.includes('xml')).toBe(true);
  });
});
