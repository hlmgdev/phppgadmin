import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Table Rules Management (TCR, TDR)', () => {
  const superUser = process.env.DB_SUPER_USER || 'postgres';
  const superPassword = process.env.DB_SUPER_PASSWORD || '';
  const dbName = 'test_rules_db';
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

    // Create initial table: student
    await page.goto(`http://localhost:8080/database.php?server=localhost:5432:allow&database=${dbName}&subject=database&action=sql`);
    
    const initSql = `
      CREATE TABLE student (
          id integer PRIMARY KEY,
          name character varying
      );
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
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Rules E2E tests because connected database is not configured');
    
    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');
  });

  // TCR01 - Create a rule for a table
  test('TCR01 - Create a rule for a table', async ({ page }) => {
    await page.goto(`http://localhost:8080/rules.php?server=localhost:5432:allow&action=create_rule&database=${dbName}&schema=public&table=student&subject=table`);
    
    await page.locator('input[name="name"]').fill('insert_stu_rule');
    await page.locator('select[name="event"]').selectOption('INSERT');
    await page.locator('input[name="where"]').fill('');
    await page.locator('input[type="radio"][value="NOTHING"]').check();
    
    await page.locator('input[type="submit"][name="ok"]').click();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Rule created') || bodyText.includes('criada')).toBe(true);
  });

  // TCR02 - Cancel creating a rule for a table
  test('TCR02 - Cancel creating a rule for a table', async ({ page }) => {
    await page.goto(`http://localhost:8080/rules.php?server=localhost:5432:allow&action=create_rule&database=${dbName}&schema=public&table=student&subject=table`);
    
    await page.locator('input[name="name"]').fill('insert_stu_rule_temp');
    await page.locator('select[name="event"]').selectOption('INSERT');
    await page.locator('input[name="where"]').fill('');
    await page.locator('input[id="instead"]').check();
    
    await page.locator('input[type="submit"][name="cancel"]').click();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Rule created') || bodyText.includes('criada')).toBe(false);
  });

  // TDR03 - Cancel the drop rule operation
  test('TDR03 - Cancel the drop rule operation', async ({ page }) => {
    await page.goto(`http://localhost:8080/rules.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&reltype=table&table=student&subject=rule&rule=insert_stu_rule`);
    
    await page.locator('input[type="submit"][name="no"]').click();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Rule dropped') || bodyText.includes('removida')).toBe(false);
  });

  // TDR01 - Drop a rule from the table
  test('TDR01 - Drop a rule from the table', async ({ page }) => {
    await page.goto(`http://localhost:8080/rules.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&reltype=table&table=student&subject=rule&rule=insert_stu_rule`);
    
    await page.locator('input[type="submit"][name="yes"]').click();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Rule dropped') || bodyText.includes('removida')).toBe(true);
  });

  // TDR02 - Drop a rule from the table with CASCADE checked
  test('TDR02 - Drop a rule from the table with CASCADE checked', async ({ page }) => {
    // 1. Re-create the rule with SOMETHING and a dummy action
    await page.goto(`http://localhost:8080/rules.php?server=localhost:5432:allow&action=create_rule&database=${dbName}&schema=public&table=student&subject=table`);
    await page.locator('input[name="name"]').fill('insert_stu_rule');
    await page.locator('select[name="event"]').selectOption('INSERT');
    await page.locator('input[name="where"]').fill('');
    
    // Choose SOMETHING radio and fill action
    await page.locator('input[type="radio"][value="SOMETHING"]').check();
    await page.locator('input[name="raction"]').fill('SELECT 1;');
    await page.locator('input[type="submit"][name="ok"]').click();
    
    // Verify creation succeeded
    let bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Rule created') || bodyText.includes('criada')).toBe(true);

    // 2. Perform confirm_drop with CASCADE
    await page.goto(`http://localhost:8080/rules.php?server=localhost:5432:allow&action=confirm_drop&database=${dbName}&schema=public&reltype=table&table=student&subject=rule&rule=insert_stu_rule`);
    await page.locator('input[id="cascade"]').check();
    await page.locator('input[type="submit"][name="yes"]').click();
    
    bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Rule dropped') || bodyText.includes('removida')).toBe(true);
  });
});
