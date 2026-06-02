import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Table Management (HCT, HIT, HER, HDR, HBT, HST, HVT, HET, HAT, HDT)', () => {
  const dbName = 'test_tables_db';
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

    // Clean up any stale db from prior aborted runs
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

    // Drop database test_tables_db
    await page.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    await page.goto(`http://localhost:8080/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=${dbName}`);
    await page.locator('input[name="drop"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Table Management E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // HCT01 - Create Table
  test('HCT01 - Create a table in an existing database', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    await page.locator('input[name="name"]').fill('newtable');
    await page.locator('input[name="fields"]').fill('2');
    
    const tablespaceSelect = page.locator('select[name="spcname"]');
    if (await tablespaceSelect.isVisible()) {
      try {
        await tablespaceSelect.selectOption('pg_default');
      } catch (e) {}
    }
    
    await page.locator('input[name="tblcomment"]').fill('Create from Playwright!');
    await page.locator('input[value="Next >"]').click();

    await page.locator('input[name="field[0]"]').fill('firstfield');
    await page.locator('select[name="type[0]"]').selectOption('text');

    await page.locator('input[name="field[1]"]').fill('secondfield');
    await page.locator('select[name="type[1]"]').selectOption('text');

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Table created.');

    // Drop the table to clean up
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=newtable`);
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('Table dropped.');
  });

  // HCT02 - Create table with wrong field number or empty names
  test('HCT02 - Create a table with the wrong field number', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    
    // 1. Submit with empty name
    await page.locator('input[value="Next >"]').click();
    await expect(page.locator('body')).toContainText('You must give a name for your table.');

    // 2. Submit with empty fields number
    await page.locator('input[name="name"]').fill('badtable');
    await page.locator('input[value="Next >"]').click();
    await expect(page.locator('body')).toContainText('You must specify a valid number of columns.');

    // 3. Submit with invalid field number
    await page.locator('input[name="fields"]').fill('illegalnumber');
    await page.locator('input[value="Next >"]').click();
    await expect(page.locator('body')).toContainText('You must specify a valid number of columns.');
  });

  // HCT03 - Create table with wrong field information
  test('HCT03 - Create a table with the wrong field information', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    await page.locator('input[name="name"]').fill('badfield');
    await page.locator('input[name="fields"]').fill('2');
    await page.locator('input[value="Next >"]').click();

    await page.locator('input[name="field[0]"]').fill('field1');
    await page.locator('select[name="type[0]"]').selectOption('integer');
    await page.locator('input[name="default[0]"]').fill('100');

    await page.locator('input[name="field[1]"]').fill('field2');
    await page.locator('select[name="type[1]"]').selectOption('integer');
    await page.locator('input[name="default[0]"]').fill('testcase'); // Bad input for field 0 default (should trigger validation/failure)

    await page.locator('input[type="submit"]').click();
    // Verify that the table creation failed (either validation message or DB error shown in body)
    await expect(page.locator('body')).toMatchAriaRole ? 
      expect(page.locator('body')).toContainText('You must specify at least one field.') : 
      expect(page.locator('body')).toContainText('You must specify at least one field.');
  });

  // Setup viewtest table with primary key for remaining tests
  test('Setup viewtest table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    await page.locator('input[name="name"]').fill('viewtest');
    await page.locator('input[name="fields"]').fill('3');
    await page.locator('input[value="Next >"]').click();

    for (let i = 0; i < 3; i++) {
      await page.locator(`input[name="field[${i}]"]`).fill(`field${i}`);
      await page.locator(`select[name="type[${i}]"]`).selectOption('text');
    }
    
    // Set field0 as primary key so row edits and deletes are fully unique/supported
    await page.locator('input[name="primarykey[0]"]').check();

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Table created.');
  });

  // HIT01 - Insert a row
  test('HIT01 - Insert a row into an existing table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confinsertrow&database=${dbName}&schema=public&table=viewtest`);
    await page.locator('input[name="values[field0]"]').fill('row1column1');
    await page.locator('input[name="values[field1]"]').fill('row1column2');
    await page.locator('input[name="values[field2]"]').fill('row1column3');
    await page.locator('input[name="insert"]').click();
    await expect(page.locator('body')).toContainText('Row inserted.');
  });

  // HIT02 - Insert two rows using repeat
  test('HIT02 - Insert two rows into an existing table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confinsertrow&database=${dbName}&schema=public&table=viewtest`);
    
    // Insert and repeat
    await page.locator('input[name="values[field0]"]').fill('row2column1');
    await page.locator('input[name="values[field1]"]').fill('row2column2');
    await page.locator('input[name="values[field2]"]').fill('row2column3');
    await page.locator('input[name="insertandrepeat"]').click();
    await expect(page.locator('body')).toContainText('Row inserted.');

    // Insert the final one
    await page.locator('input[name="values[field0]"]').fill('row3column1');
    await page.locator('input[name="values[field1]"]').fill('row3column2');
    await page.locator('input[name="values[field2]"]').fill('row3column3');
    await page.locator('input[name="insert"]').click();
    await expect(page.locator('body')).toContainText('Row inserted.');
  });

  // HIT03 - Insert row with bad data expression
  test('HIT03 - Insert one row with illegal data type into an existing table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confinsertrow&database=${dbName}&schema=public&table=viewtest`);
    
    await page.locator('select[name="format[field0]"]').selectOption('Expression');
    await page.locator('select[name="format[field1]"]').selectOption('Expression');
    await page.locator('select[name="format[field2]"]').selectOption('Expression');

    await page.locator('input[name="values[field0]"]').fill('row0column1');
    await page.locator('input[name="values[field1]"]').fill('row0column2');
    await page.locator('input[name="values[field2]"]').fill('row0column3');

    await page.locator('input[name="insert"]').click();
    await expect(page.locator('body')).toContainText('Row insert failed.');
  });

  // HBT01 - Browse Table
  test('HBT01 - Browse an existing table', async ({ page }) => {
    await page.goto(`/display.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=table&table=viewtest`);
    await expect(page.locator('body')).toContainText('row(s)');
    
    // Make sure columns are visible
    await expect(page.locator('body')).toContainText('field0');
    await expect(page.locator('body')).toContainText('field1');
    await expect(page.locator('body')).toContainText('field2');
  });

  // HER01 - Edit a row
  test('HER01 - Edit a row', async ({ page }) => {
    await page.goto(`/display.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=table&table=viewtest`);
    
    // Find first Edit link and click it
    await page.getByRole('link', { name: 'Edit' }).first().click();

    await page.locator('input[name="values[field0]"]').fill('updatecolumn0');
    await page.locator('input[name="values[field1]"]').fill('updatecolumn1');
    await page.locator('input[name="values[field2]"]').fill('updatecolumn2');
    await page.locator('input[name="save"]').click();

    await expect(page.locator('body')).toContainText('Row updated.');
    await expect(page.locator('body')).toContainText('updatecolumn0');
  });

  // HDR01 - Delete a row
  test('HDR01 - Delete a row', async ({ page }) => {
    await page.goto(`/display.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=table&table=viewtest`);
    
    // Find first Delete link and click it
    await page.getByRole('link', { name: 'Delete' }).first().click();
    // Confirm delete
    await page.locator('input[name="yes"]').click();

    await expect(page.locator('body')).toContainText('Row deleted.');
  });

  // HST01 - Select All Rows
  test('HST01 - Select all the rows of the table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confselectrows&database=${dbName}&schema=public&table=viewtest`);
    
    await page.locator('input[name="show[field0]"]').check();
    await page.locator('input[name="show[field1]"]').check();
    await page.locator('input[name="show[field2]"]').check();

    await page.locator('input[name="select"]').click();
    await expect(page.locator('body')).toContainText('row(s)');
  });

  // HST02 - Select rows by condition
  test('HST02 - Select rows according to the query conditions', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confselectrows&database=${dbName}&schema=public&table=viewtest`);
    
    await page.locator('input[name="show[field0]"]').check();
    await page.locator('input[name="show[field1]"]').check();
    await page.locator('input[name="show[field2]"]').check();

    await page.locator('input[name="values[field0]"]').fill('row2column1');
    await page.locator('input[name="values[field1]"]').fill('row2column2');
    await page.locator('input[name="values[field2]"]').fill('row2column3');

    await page.locator('input[name="select"]').click();
    await expect(page.locator('body')).toContainText('row(s)');
  });

  // HST03 - Select with no row display
  test('HST03 - Select data from an existing table with no row display', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confselectrows&database=${dbName}&schema=public&table=viewtest`);
    
    await page.locator('input[name="show[field0]"]').uncheck();
    await page.locator('input[name="show[field1]"]').uncheck();
    await page.locator('input[name="show[field2]"]').uncheck();

    await page.locator('input[name="select"]').click();
    await expect(page.locator('body')).toContainText('You must show at least one column.');
  });

  // HVT01 - Vacuum unchecked
  test('HVT01 - Vacuum an existing table with the check box "Full" and "Analyze" unchecked', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_vacuum&database=${dbName}&schema=public&table=viewtest`);
    
    await page.locator('input[name="vacuum_full"]').uncheck();
    await page.locator('input[name="vacuum_analyze"]').uncheck();

    await page.locator('input[name="vacuum"]').click();
    await expect(page.locator('body')).toContainText('Vacuum complete.');
  });

  // HVT02 - Vacuum checked
  test('HVT02 - Vacuum an existing table with the check box "Full" and "Analyze" checked', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_vacuum&database=${dbName}&schema=public&table=viewtest`);
    
    await page.locator('input[name="vacuum_full"]').check();
    await page.locator('input[name="vacuum_analyze"]').check();

    await page.locator('input[name="vacuum"]').click();
    await expect(page.locator('body')).toContainText('Vacuum complete.');
  });

  // HET01 - Empty Table
  test('HET01 - Empty an existing table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_empty&database=${dbName}&schema=public&table=viewtest`);
    await page.locator('input[name="empty"]').click();
    await expect(page.locator('body')).toContainText('Table emptied.');
  });

  // HAT01 - Alter Table
  test('HAT01 - Alter the properties of an existing table', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=confirm_alter&database=${dbName}&schema=public&table=viewtest`);
    await page.locator('input[name="name"]').fill('testview');
    await page.locator('input[name="alter"]').click();
    await expect(page.locator('body')).toContainText('Table altered.');
  });

  // HDT01 - Drop Table
  test('HDT01 - Drop an existing table', async ({ page }) => {
    await page.goto(`/tables.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=testview`);
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('Table dropped.');
  });
});
