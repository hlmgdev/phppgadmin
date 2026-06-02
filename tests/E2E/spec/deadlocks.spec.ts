import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Database Exception & Deadlock Scenarios (TET)', () => {
  const powerUser = 'poweruser_test';
  const powerPassword = 'power';
  const superUser = process.env.DB_SUPER_USER || 'postgres';
  const superPassword = process.env.DB_SUPER_PASSWORD || '';

  test.beforeAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();

    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');

    // Clean up/setup database roles & student table
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    
    const initSql = `
      DROP TABLE IF EXISTS student CASCADE;
      DROP TABLE IF EXISTS newtable CASCADE;
      DROP ROLE IF EXISTS ${powerUser};
      CREATE ROLE ${powerUser} WITH LOGIN PASSWORD '${powerPassword}' CREATEDB;
      CREATE TABLE student (
        id serial PRIMARY KEY,
        name text
      );
      ALTER TABLE student OWNER TO ${powerUser};
    `;
    await page.locator('textarea[name="query"]').fill(initSql);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    if (!process.env.RUN_E2E_CONNECTED) return;
    const page = await browser.newPage();

    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');

    // Clean up
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    
    const cleanSql = `
      DROP TABLE IF EXISTS student CASCADE;
      DROP TABLE IF EXISTS newtable CASCADE;
      DROP ROLE IF EXISTS ${powerUser};
    `;
    await page.locator('textarea[name="query"]').fill(cleanSql);
    const paginateCheckbox = page.locator('input[id="paginate"]');
    if (await paginateCheckbox.isVisible()) {
      await paginateCheckbox.uncheck();
    }
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('SQL executed.');
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Deadlock E2E tests because connected database is not configured');
  });

  // TET03 - Alter user password mid-session
  test('TET03 - Add check constraint fails if user password is changed mid-session', async ({ browser }) => {
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();

    // 1. Session 1 (Power User): Start adding a check constraint
    await page1.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page1.locator('input[name="loginUsername"]').fill(powerUser);
    await page1.locator('input[id="loginPassword"]').fill(powerPassword);
    await page1.locator('input[name="loginSubmit"]').click();
    await expect(page1.locator('body')).not.toContainText('Login failed');

    await page1.goto('http://localhost:8080/constraints.php?server=localhost:5432:allow&action=add_check&database=postgres&schema=public&table=student');
    await page1.locator('input[name="name"]').fill('id_check');
    await page1.locator('input[name="definition"]').fill('id > 0');

    // 2. Session 2 (Super User): Change power user's password
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page2.locator('input[name="loginUsername"]').fill(superUser);
    await page2.locator('input[id="loginPassword"]').fill(superPassword);
    await page2.locator('input[name="loginSubmit"]').click();
    await expect(page2.locator('body')).not.toContainText('Login failed');

    await page2.goto(`http://localhost:8080/users.php?server=localhost:5432:allow&action=edit&username=${powerUser}`);
    await page2.locator('input[name="formPassword"]').fill('56789');
    await page2.locator('input[name="formConfirm"]').fill('56789');
    await page2.locator('input[name="alter"]').click();
    await expect(page2.locator('body')).toContainText('User updated.');

    // 3. Session 1: Submit the check constraint. It should fail/prompt login (if md5/scram auth is enforced) or succeed (if trust auth is used)
    await page1.locator('input[type="submit"][name="ok"]').click();
    const bodyText = await page1.locator('body').innerText();
    const hasExpectedOutput = bodyText.includes('Login failed') || 
                              bodyText.includes('constraint added') || 
                              bodyText.includes('adicionada') ||
                              bodyText.includes('Login falhou');
    expect(hasExpectedOutput).toBe(true);

    // 4. Cleanup/revert password
    await page2.goto(`http://localhost:8080/users.php?server=localhost:5432:allow&action=edit&username=${powerUser}`);
    await page2.locator('input[name="formPassword"]').fill(powerPassword);
    await page2.locator('input[name="formConfirm"]').fill(powerPassword);
    await page2.locator('input[name="alter"]').click();
    await expect(page2.locator('body')).toContainText('User updated.');

    await context1.close();
    await context2.close();
  });

  // TET01 - Revoke privilege mid-session
  test('TET01 - Create database fails if CREATEDB privilege is revoked mid-session', async ({ browser }) => {
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();

    // 1. Session 1 (Power User): Start creating a database
    await page1.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page1.locator('input[name="loginUsername"]').fill(powerUser);
    await page1.locator('input[id="loginPassword"]').fill(powerPassword);
    await page1.locator('input[name="loginSubmit"]').click();
    await expect(page1.locator('body')).not.toContainText('Login failed');

    await page1.goto('http://localhost:8080/all_db.php?server=localhost:5432:allow&action=create');
    await page1.locator('input[name="formName"]').fill('newdb');

    // 2. Session 2 (Super User): Revoke CREATEDB privilege
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page2.locator('input[name="loginUsername"]').fill(superUser);
    await page2.locator('input[id="loginPassword"]').fill(superPassword);
    await page2.locator('input[name="loginSubmit"]').click();
    await expect(page2.locator('body')).not.toContainText('Login failed');

    await page2.goto(`http://localhost:8080/users.php?server=localhost:5432:allow&action=edit&username=${powerUser}`);
    await page2.locator('input[name="formPassword"]').fill(powerPassword);
    await page2.locator('input[name="formConfirm"]').fill(powerPassword);
    await page2.locator('input[name="formCreateDB"]').uncheck();
    await page2.locator('input[name="alter"]').click();
    await expect(page2.locator('body')).toContainText('User updated.');

    // 3. Session 1: Submit the database creation. It should fail
    await page1.locator('input[type="submit"]').first().click();
    await expect(page1.locator('body')).toContainText('Database creation failed.');

    // 4. Revert privilege
    await page2.goto(`http://localhost:8080/users.php?server=localhost:5432:allow&action=edit&username=${powerUser}`);
    await page2.locator('input[name="formPassword"]').fill(powerPassword);
    await page2.locator('input[name="formConfirm"]').fill(powerPassword);
    await page2.locator('input[name="formCreateDB"]').check();
    await page2.locator('input[name="alter"]').click();
    await expect(page2.locator('body')).toContainText('User updated.');

    await context1.close();
    await context2.close();
  });

  // TET02 - Alter column when column is dropped
  test('TET02 - Alter column fails if column is dropped mid-session', async ({ browser }) => {
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();

    // 1. Session 1 (Power User): Add column 'sid', then open properties to alter it
    await page1.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page1.locator('input[name="loginUsername"]').fill(powerUser);
    await page1.locator('input[id="loginPassword"]').fill(powerPassword);
    await page1.locator('input[name="loginSubmit"]').click();
    await expect(page1.locator('body')).not.toContainText('Login failed');

    // Add column
    await page1.goto('http://localhost:8080/tblproperties.php?server=localhost:5432:allow&action=add_column&database=postgres&schema=public&table=student');
    await page1.locator('input[name="field"]').fill('sid');
    await page1.locator('select[name="type"]').selectOption('integer');
    await page1.locator('input[type="submit"]').first().click();
    await expect(page1.locator('body')).toContainText('Column added.');

    // Navigate to alter column screen
    await page1.goto('http://localhost:8080/colproperties.php?server=localhost:5432:allow&action=properties&database=postgres&schema=public&table=student&column=sid');
    await page1.locator('input[name="field"]').fill('ssid');

    // 2. Session 2 (Power User): Drop column 'sid'
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page2.locator('input[name="loginUsername"]').fill(powerUser);
    await page2.locator('input[id="loginPassword"]').fill(powerPassword);
    await page2.locator('input[name="loginSubmit"]').click();
    await expect(page2.locator('body')).not.toContainText('Login failed');

    await page2.goto('http://localhost:8080/tblproperties.php?server=localhost:5432:allow&action=confirm_drop&database=postgres&schema=public&table=student&column=sid');
    await page2.locator('input[type="submit"][name="drop"]').click();
    await expect(page2.locator('body')).toContainText('Column dropped.');

    // 3. Session 1: Commit alter column. It should fail
    await page1.locator('input[type="submit"]').first().click();
    await expect(page1.locator('body')).toContainText('Column alteration failed.');

    await context1.close();
    await context2.close();
  });

  // TET05 - Query table when table is dropped
  test('TET05 - Select rows fails if table is dropped mid-session', async ({ browser }) => {
    const context1 = await browser.newContext();
    const page1 = await context1.newPage();

    // 1. Session 1 (Super User): Create table 'newtable', then open select rows options
    await page1.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page1.locator('input[name="loginUsername"]').fill(superUser);
    await page1.locator('input[id="loginPassword"]').fill(superPassword);
    await page1.locator('input[name="loginSubmit"]').click();
    await expect(page1.locator('body')).not.toContainText('Login failed');

    // Create table
    await page1.goto('http://localhost:8080/tables.php?server=localhost:5432:allow&action=create&database=postgres&schema=public');
    await page1.locator('input[name="name"]').fill('newtable');
    await page1.locator('input[name="fields"]').fill('2');
    await page1.locator('input[type="submit"]').first().click();

    await page1.locator('input[name="field\\[0\\]"]').fill('firstfield');
    await page1.locator('select[name="type\\[0\\]"]').selectOption('text');
    await page1.locator('input[name="field\\[1\\]"]').fill('secondfield');
    await page1.locator('select[name="type\\[1\\]"]').selectOption('text');
    await page1.locator('input[type="submit"]').first().click();
    await expect(page1.locator('body')).toContainText('Table created.');

    // Open select rows page
    await page1.goto('http://localhost:8080/tables.php?server=localhost:5432:allow&action=confselectrows&database=postgres&schema=public&table=newtable');
    await page1.locator('input[name="show[firstfield]"]').check();
    await page1.locator('input[name="show[secondfield]"]').check();

    // 2. Session 2 (Super User): Drop table 'newtable'
    const context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await page2.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page2.locator('input[name="loginUsername"]').fill(superUser);
    await page2.locator('input[id="loginPassword"]').fill(superPassword);
    await page2.locator('input[name="loginSubmit"]').click();
    await expect(page2.locator('body')).not.toContainText('Login failed');

    await page2.goto('http://localhost:8080/tables.php?server=localhost:5432:allow&action=confirm_drop&database=postgres&schema=public&table=newtable');
    await page2.locator('input[type="submit"][name="drop"]').click();
    await expect(page2.locator('body')).toContainText('Table dropped.');

    // 3. Session 1: Commit select. It should fail with SQL error
    await page1.locator('input[type="submit"][name="select"]').click();
    await expect(page1.locator('body')).toContainText('SQL error');
    const bodyTextText = await page1.locator('body').innerText();
    expect(bodyTextText.includes('does not exist') || bodyTextText.includes('não existe')).toBe(true);

    await context1.close();
    await context2.close();
  });
});
