import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

test.describe.configure({ mode: 'serial' });

test.describe('Import & Export Management (CED & CID)', () => {
  const dbName = 'test_importexport_db';
  let dbCreated = false;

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

    // Clean up any stale db from prior runs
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
    await page.locator('input[type="submit"]').click();
    dbCreated = true;

    // Create sequence student_id_seq and table student inside the new database
    await page.goto(`http://localhost:8080/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=sql`);
    
    const querySql = `
      CREATE SEQUENCE student_id_seq;
      CREATE TABLE student (
          id integer NOT NULL DEFAULT nextval('student_id_seq'),
          name character varying,
          birthday date,
          resume text
      );
      ALTER TABLE ONLY student ADD CONSTRAINT student_pkey PRIMARY KEY (id);
    `;
    await page.locator('textarea[name="query"]').fill(querySql);
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Query returned successfully');

    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    if (!dbCreated) return;
    const page = await browser.newPage();
    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    // Log in to server
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Drop database test_importexport_db
    await page.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    await page.goto(`http://localhost:8080/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=${dbName}`);
    await page.locator('input[name="drop"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Import/Export E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // CED01 - Export server data with "COPY" format
  test('CED01 - Test to export server data with "COPY" format', async ({ page }) => {
    await page.goto(`/all_db.php?server=localhost:5432:allow&action=export`);
    await page.locator('input[id="what1"]').check(); // Data only
    await page.locator('select[name="d_format"]').selectOption('copy');
    await page.locator('input[id="output1"]').check(); // Show in browser

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText(dbName);
  });

  // CED02 - Export server structure with "SQL" format (download)
  test('CED02 - Test to export server structure with "SQL" format', async ({ page }) => {
    await page.goto(`/all_db.php?server=localhost:5432:allow&action=export`);
    await page.locator('input[id="what2"]').check(); // Structure only
    await page.locator('select[name="d_format"]').selectOption('sql');
    await page.locator('input[id="output2"]').check(); // Download file

    const downloadPromise = page.waitForEvent('download');
    await page.locator('input[type="submit"]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.sql');
    
    const filePath = await download.path();
    const fileContent = fs.readFileSync(filePath, 'utf8');
    expect(fileContent).toContain(dbName);
  });

  // CED03 - Export database data with "SQL" format
  test('CED03 - Test to export database data with "SQL" format', async ({ page }) => {
    await page.goto(`/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=export`);
    await page.locator('input[id="what1"]').check(); // Data only
    await page.locator('select[name="d_format"]').selectOption('sql');
    await page.locator('input[id="output1"]').check(); // Show

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('student');
  });

  // CED04 - Export database structure with "COPY" format (download)
  test('CED04 - Test to export database structure with "COPY" format', async ({ page }) => {
    await page.goto(`/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=export`);
    await page.locator('input[id="what2"]').check(); // Structure only
    await page.locator('select[name="d_format"]').selectOption('copy');
    await page.locator('input[id="output2"]').check(); // Download

    const downloadPromise = page.waitForEvent('download');
    await page.locator('input[type="submit"]').click();
    const download = await downloadPromise;
    
    const filePath = await download.path();
    const fileContent = fs.readFileSync(filePath, 'utf8');
    expect(fileContent).toContain('CREATE TABLE student');
  });

  // CED05 - Export table data with "XML" and "XHTML" format
  test('CED05 - Test to export table data with "XML" and "XHTML" format', async ({ page }) => {
    // 1. Insert row
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confinsertrow&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="values[name]"]').fill('testname');
    await page.locator('input[name="values[birthday]"]').fill('2005-05-31');
    await page.locator('input[name="values[resume]"]').fill('test resume');
    await page.locator('input[name="insert"]').click();
    await expect(page.locator('body')).toContainText('Row inserted.');

    // 2. Export XML (show)
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=student&subject=table&action=export`);
    await page.locator('input[id="what1"]').check(); // Data only
    await page.locator('select[name="d_format"]').selectOption('xml');
    await page.locator('input[id="output1"]').check(); // Show
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('xml version=');
    await expect(page.locator('body')).toContainText('testname');

    // 3. Export XHTML (show)
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=student&subject=table&action=export`);
    await page.locator('input[id="what1"]').check(); // Data only
    await page.locator('select[name="d_format"]').selectOption('html');
    await page.locator('input[id="output1"]').check(); // Show
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('testname');

    // 4. Empty table student
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_empty&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="empty"]').click();
    await expect(page.locator('body')).toContainText('Table emptied.');
  });

  // CED06 - Export table structure and data with "SQL" format (download)
  test('CED06 - Test to export table structure and data with "SQL" format', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=student&subject=table&action=export`);
    await page.locator('input[id="what3"]').check(); // Structure and data
    await page.locator('select[name="sd_format"]').selectOption('sql');
    await page.locator('input[id="output2"]').check(); // Download

    const downloadPromise = page.waitForEvent('download');
    await page.locator('input[type="submit"]').click();
    const download = await downloadPromise;

    const filePath = await download.path();
    const fileContent = fs.readFileSync(filePath, 'utf8');
    expect(fileContent).toContain('CREATE TABLE student');
  });

  // CED07 - Export view structure
  test('CED07 - Test to export view structure', async ({ page }) => {
    await page.goto(`/viewproperties.php?server=localhost:5432:allow&database=${dbName}&schema=pg_catalog&view=pg_user&subject=view&action=export`);
    
    const cleanCheckbox = page.locator('input[name="s_clean"]');
    if (await cleanCheckbox.isVisible()) {
      await cleanCheckbox.check();
    }
    
    await page.locator('input[id="output1"]').check(); // Show
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('CREATE VIEW pg_user');
  });

  // CID01 - Import XML format data into the table
  test('CID01 - Test to import XML format data into the table', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=student&subject=table&action=import`);
    
    const formatSelect = page.locator('select[name="format"]');
    // Select XML option if available, otherwise skip (since some PHP environments might not have xml extension enabled)
    const options = await formatSelect.locator('option').allTextContents();
    if (options.includes('XML')) {
      await formatSelect.selectOption('xml');
      
      const xmlPath = path.resolve('c:\\Repos\\phppgadmin\\tests\\simpletests\\data\\student.xml');
      await page.locator('input[name="source"]').setInputFiles(xmlPath);
      await page.locator('input[type="submit"]').click();
      
      await expect(page.locator('body')).toContainText('File imported.');
      
      // Empty the table to clean up
      await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_empty&database=${dbName}&schema=public&table=student`);
      await page.locator('input[name="empty"]').click();
      await expect(page.locator('body')).toContainText('Table emptied.');
    } else {
      test.skip(true, 'Skipping XML import test because XML format option is not supported/available');
    }
  });

  // CID02 - Import incorrect text format data into the table
  test('CID02 - Test to import incorrect text format data into the table', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&database=${dbName}&schema=public&table=student&subject=table&action=import`);
    
    await page.locator('select[name="format"]').selectOption('auto');
    const txtPath = path.resolve('c:\\Repos\\phppgadmin\\tests\\simpletests\\data\\student.txt');
    await page.locator('input[name="source"]').setInputFiles(txtPath);
    await page.locator('input[type="submit"]').click();

    // Verify import error displays
    await expect(page.locator('body')).toContainText('Import error on line 2.');
  });
});
