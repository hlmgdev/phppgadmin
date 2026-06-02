import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Columns & Constraints Management (TNC, TAC, TDC, TAC_c)', () => {
  const dbName = 'test_columns_constraints_db';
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

    // Create initial tables: student, college_student, department
    await page.goto(`http://localhost:8080/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=sql`);
    
    const querySql = `
      CREATE TABLE student (
          id integer NOT NULL,
          name character varying,
          birthday date,
          resume text
      );

      CREATE TABLE college_student (
          id integer NOT NULL,
          college_name character varying
      );

      CREATE TABLE department (
          id integer PRIMARY KEY,
          name character varying
      );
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

    // Drop database
    await page.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow');
    await page.goto(`http://localhost:8080/all_db.php?server=localhost:5432:allow&action=confirm_drop&subject=database&dropdatabase=${dbName}`);
    await page.locator('input[name="drop"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Columns & Constraints E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  /* =========================================================================
     COLUMN TESTS (ColumnTest.php)
     ========================================================================= */

  // TNC01 - Add a column to the table
  test('TNC01 - Add a column to the table', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=add_column&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="field"]').fill('sid');
    await page.locator('select[name="type"]').selectOption('integer');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Column added.');
  });

  // TNC02 - Add a column with the same name as the existing one (should fail)
  test('TNC02 - Add a column with the same name as the existing one', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=add_column&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="field"]').fill('sid');
    await page.locator('select[name="type"]').selectOption('integer');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Column addition failed.');
  });

  // TNC03 - Cancel the add column operation
  test('TNC03 - Cancel the add column operation', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=add_column&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="field"]').fill('sid2');
    await page.locator('select[name="type"]').selectOption('integer');
    await page.locator('input[name="cancel"]').click();

    await expect(page.locator('body')).not.toContainText('Column added.');
  });

  // TAC01 - Alter a column of the table
  test('TAC01 - Alter a column of the table', async ({ page }) => {
    await page.goto(`/colproperties.php?server=localhost:5432:allow&action=properties&database=${dbName}&schema=public&table=student&column=sid`);
    await page.locator('select[name="type"]').selectOption('character');
    await page.locator('input[name="length"]').fill('18');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Column altered.');
  });

  // TAC02 - Alter a column to be of negative length (should fail)
  test('TAC02 - Alter a column to be of negative length', async ({ page }) => {
    await page.goto(`/colproperties.php?server=localhost:5432:allow&action=properties&database=${dbName}&schema=public&table=student&column=sid`);
    await page.locator('select[name="type"]').selectOption('character');
    await page.locator('input[name="length"]').fill('-2');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Column alteration failed.');
  });

  // TAC03 - Cancel the alter column operation
  test('TAC03 - Cancel the alter column operation', async ({ page }) => {
    await page.goto(`/colproperties.php?server=localhost:5432:allow&action=properties&database=${dbName}&schema=public&table=student&column=sid`);
    await page.locator('select[name="type"]').selectOption('character');
    await page.locator('input[name="length"]').fill('20');
    await page.locator('input[name="cancel"]').click();

    await expect(page.locator('body')).not.toContainText('Column altered.');
  });

  // TDC03 - Cancel the drop column operation
  test('TDC03 - Cancel the drop column operation', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&column=sid`);
    await page.locator('input[name="cancel"]').click();

    await expect(page.locator('body')).not.toContainText('Column dropped.');
  });

  // TDC01 - Drop a column from the table
  test('TDC01 - Drop a column from the table', async ({ page }) => {
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&column=sid`);
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Column dropped.');
  });

  // TDC02 - Drop a column with "CASCADE" checked
  test('TDC02 - Drop a column with "CASCADE" checked', async ({ page }) => {
    // 1. Re-add sid column
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=add_column&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="field"]').fill('sid');
    await page.locator('select[name="type"]').selectOption('integer');
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Column added.');

    // 2. Drop sid with cascade checked
    await page.goto(`/tblproperties.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&column=sid`);
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Column dropped.');
  });


  /* =========================================================================
     CONSTRAINT TESTS (ConstraintsTest.php)
     ========================================================================= */

  // TAC01_c - Test creating a check constraint in a table
  test('TAC01_c - Test creating a check constraint in a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=add_check&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="name"]').fill('id_check');
    await page.locator('input[name="definition"]').fill('id > 0');
    await page.locator('input[type="submit"]').click();

    await expect(page.locator('body')).toContainText('Check constraint added.');
  });

  // TDC02_c - Test dropping a check constraint in a table
  test('TDC02_c - Test dropping a check constraint in a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&constraint=id_check&type=c`);
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Constraint dropped.');
  });

  // TAC02_c - Test adding a unique key to a table
  test('TAC02_c - Test adding a unique key to a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=add_unique_key&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="name"]').fill('unique_name');
    
    // Select column 'name' from TableColumnList and move to IndexColumnList[] using >> button
    await page.locator('select[name="TableColumnList"]').selectOption('name');
    await page.locator('input[name="add"]').click();

    const tablespaceSelect = page.locator('select[name="tablespace"]');
    if (await tablespaceSelect.isVisible()) {
      try {
        await tablespaceSelect.selectOption('pg_default');
      } catch (e) {}
    }

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Unique key added.');
  });

  // TDC01_c - Test dropping a unique constraint in a table
  test('TDC01_c - Test dropping a unique constraint in a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&constraint=unique_name&type=u`);
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Constraint dropped.');
  });

  // TAC03_c - Test adding a primary key to a table
  test('TAC03_c - Test adding a primary key to a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=add_primary_key&database=${dbName}&schema=public&table=college_student`);
    await page.locator('input[name="name"]').fill('primary_id');

    // Move 'id' to IndexColumnList[] using >> button
    await page.locator('select[name="TableColumnList"]').selectOption('id');
    await page.locator('input[name="add"]').click();

    const tablespaceSelect = page.locator('select[name="tablespace"]');
    if (await tablespaceSelect.isVisible()) {
      try {
        await tablespaceSelect.selectOption('pg_default');
      } catch (e) {}
    }

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Primary key added.');
  });

  // TDC03_c - Test dropping a primary key constraint in a table
  test('TDC03_c - Test dropping a primary key constraint in a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=college_student&constraint=primary_id&type=p`);
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Constraint dropped.');
  });

  // TAC04_c - Test adding a foreign key to a table
  test('TAC04_c - Test adding a foreign key to a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=add_foreign_key&database=${dbName}&schema=public&table=student`);
    await page.locator('input[name="name"]').fill('foreign_id');

    // Move 'id' to IndexColumnList[] using >> button for source column
    await page.locator('select[name="TableColumnList"]').selectOption('id');
    await page.locator('input[name="add"]').click();

    // Select target table 'department'
    await page.locator('select[name="target"]').selectOption({ label: 'department' });
    await page.locator('input[type="submit"]').click(); // Next stage

    // In Stage 2, select the target key column 'id' and move to IndexColumnList[]
    await page.locator('select[name="TableColumnList"]').selectOption('id');
    await page.locator('input[name="add"]').click();

    await page.locator('select[name="upd_action"]').selectOption('RESTRICT');
    await page.locator('select[name="del_action"]').selectOption('RESTRICT');

    await page.locator('input[type="submit"]').click(); // Save FK
    await expect(page.locator('body')).toContainText('Foreign key added.');
  });

  // TDC04_c - Test dropping a foreign key constraint in a table
  test('TDC04_c - Test dropping a foreign key constraint in a table', async ({ page }) => {
    await page.goto(`/constraints.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&table=student&constraint=foreign_id&type=f`);
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Constraint dropped.');
  });
});
