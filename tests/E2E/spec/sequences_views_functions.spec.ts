import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Sequences, Views & Functions Management', () => {
  const dbName = 'test_sequences_views_functions_db';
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

    // Create a physical table 'viewtest' inside the new database for view tests
    await page.goto(`http://localhost:8080/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=sql`);
    const querySql = `
      CREATE TABLE viewtest (
          field0 text,
          field1 text,
          field2 text
      );
    `;
    await page.locator('textarea[name="query"]').fill(querySql);
    await page.locator('input[type="submit"]').click();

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
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Sequences, Views & Functions E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  /* =========================================================================
     SEQUENCE TESTS (SequenceTest.php)
     ========================================================================= */

  test('HCS01 - Create a sequence', async ({ page }) => {
    await page.goto(`/sequences.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    await page.locator('input[name="formSequenceName"]').fill('createsequence');
    await page.locator('input[name="formIncrement"]').fill('1');
    await page.locator('input[name="formMinValue"]').fill('1000');
    await page.locator('input[name="formMaxValue"]').fill('10000');
    await page.locator('input[name="formStartValue"]').fill('1000');
    await page.locator('input[name="formCacheValue"]').fill('5');
    await page.locator('input[name="formCycledValue"]').check();

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Sequence created.');
  });

  test('HRS01 - Reset an existing sequence', async ({ page }) => {
    await page.goto(`/sequences.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=schema`);
    await page.getByRole('link', { name: 'createsequence' }).click();
    await page.getByRole('link', { name: 'Reset' }).click();

    await expect(page.locator('body')).toContainText('Sequence reset.');
  });

  test('HDS01 - Drop a sequence', async ({ page }) => {
    await page.goto(`/sequences.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&sequence=createsequence`);
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('Sequence dropped.');
  });

  /* =========================================================================
     VIEW TESTS (ViewTest.php)
     ========================================================================= */

  test('HCV01 - Create a view in an existing table directly', async ({ page }) => {
    await page.goto(`/views.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    await page.locator('input[name="formView"]').fill('createviewdirectly');
    await page.locator('textarea[name="formDefinition"]').fill('select field0, field1 from viewtest');
    await page.locator('input[name="formComment"]').fill('Create View Directly.');

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('View created.');
  });

  test('HCV03 - Create view with illegal definition (should fail)', async ({ page }) => {
    await page.goto(`/views.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    await page.locator('input[name="formView"]').fill('createviewdirectly_bad');
    await page.locator('textarea[name="formDefinition"]').fill('select firstfield, secondfield from noexisttable');
    
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('View creation failed.');
  });

  test('HBV01 - Browse an existing view', async ({ page }) => {
    await page.goto(`/display.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=view&view=createviewdirectly`);
    await expect(page.locator('body')).toContainText('row(s)');
  });

  test('HSV01 - Select rows from an existing view', async ({ page }) => {
    await page.goto(`/views.php?server=localhost:5432:allow&action=confselectrows&database=${dbName}&schema=public&view=createviewdirectly`);
    await page.locator('input[name="show[field0]"]').check();
    await page.locator('input[name="show[field1]"]').check();
    await page.locator('input[name="values[field0]"]').fill('yes');
    await page.locator('input[name="values[field1]"]').fill('no');

    await page.locator('input[name="select"]').click();
    await expect(page.locator('body')).toContainText('No rows found.');
  });

  test('HAV01 - Alter properties of an existing view', async ({ page }) => {
    await page.goto(`/views.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=schema`);
    await page.getByRole('link', { name: 'createviewdirectly' }).click();
    
    // Click Column Alter link
    await page.getByRole('link', { name: 'Alter' }).first().click();
    await page.locator('input[name="field"]').fill('newfield0');
    await page.locator('input[name="comment"]').fill('alterintestcase');
    
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Column altered.');
  });

  test('HAD01 - Alter definition of an existing view', async ({ page }) => {
    await page.goto(`/views.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=schema`);
    await page.getByRole('link', { name: 'createviewdirectly' }).click();
    
    // View definition and alter it
    await page.getByRole('link', { name: 'Definition' }).click();
    await page.getByRole('link', { name: 'Alter' }).click();
    await page.locator('textarea[name="formDefinition"]').fill('SELECT field0 AS newfield0, field2 AS field1 FROM viewtest;');
    await page.locator('input[name="formComment"]').fill('The definition be altered.');

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('View updated.');
  });

  test('HDV01 - Drop a view', async ({ page }) => {
    await page.goto(`/views.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&view=createviewdirectly`);
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[name="drop"]').click();

    await expect(page.locator('body')).toContainText('View dropped.');
  });

  /* =========================================================================
     FUNCTION TESTS (FunctionTest.php)
     ========================================================================= */

  test('HCF01 - Create a SQL function', async ({ page }) => {
    await page.goto(`/functions.php?server=localhost:5432:allow&action=create&database=${dbName}&schema=public`);
    
    await page.locator('input[name="formFunction"]').fill('sqlplfunction');
    await page.locator('input[name="formArguments"]').fill('double precision[], double precision');
    await page.locator('select[name="formSetOf"]').selectOption('SETOF');
    await page.locator('select[name="formReturns"]').selectOption('double precision');
    await page.locator('select[name="formLanguage"]').selectOption('sql');
    await page.locator('textarea[name="formDefinition"]').fill('select $1[1] + $2');
    
    await page.locator('select[name="formProperties[0]"]').selectOption('VOLATILE');
    await page.locator('select[name="formProperties[1]"]').selectOption('RETURNS NULL ON NULL INPUT');
    await page.locator('select[name="formProperties[2]"]').selectOption('SECURITY INVOKER');

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Function created.');
  });

  test('HCF02 - Create an internal function', async ({ page }) => {
    await page.goto(`/functions.php?server=localhost:5432:allow&action=create&language=internal&database=${dbName}&schema=public`);
    
    await page.locator('input[name="formFunction"]').fill('internalfunction');
    await page.locator('input[name="formArguments"]').fill('boolean');
    await page.locator('select[name="formSetOf"]').selectOption('SETOF');
    await page.locator('select[name="formReturns"]').selectOption('name');
    await page.locator('input[name="formLinkSymbol"]').fill('current_schemas');
    
    await page.locator('select[name="formProperties[0]"]').selectOption('VOLATILE');
    await page.locator('select[name="formProperties[1]"]').selectOption('RETURNS NULL ON NULL INPUT');
    await page.locator('select[name="formProperties[2]"]').selectOption('SECURITY INVOKER');

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Function created.');
  });

  test('HAF01 - Alter function properties', async ({ page }) => {
    await page.goto(`/functions.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=schema`);
    await page.getByRole('link', { name: 'internalfunction (boolean)' }).click();
    await page.getByRole('link', { name: 'Alter' }).click();

    await page.locator('select[name="formProperties[0]"]').selectOption('IMMUTABLE');
    await page.locator('select[name="formProperties[1]"]').selectOption('CALLED ON NULL INPUT');
    await page.locator('select[name="formProperties[2]"]').selectOption('SECURITY INVOKER');

    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Function updated.');
  });

  test('HDF01 - Drop functions', async ({ page }) => {
    // 1. Drop sqlplfunction
    await page.goto(`/functions.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=schema`);
    await page.getByRole('link', { name: 'sqlplfunction (double precision[], double precision)' }).click();
    await page.getByRole('link', { name: 'Drop' }).click();
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('Function dropped.');

    // 2. Drop internalfunction
    await page.goto(`/functions.php?server=localhost:5432:allow&database=${dbName}&schema=public&subject=schema`);
    await page.getByRole('link', { name: 'internalfunction (boolean)' }).click();
    await page.getByRole('link', { name: 'Drop' }).click();
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[name="drop"]').click();
    await expect(page.locator('body')).toContainText('Function dropped.');
  });
});
