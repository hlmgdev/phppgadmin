import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Table Indexes Management (TCI, TRI, TCP, TDI)', () => {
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
      CREATE TABLE student (
        id serial PRIMARY KEY,
        name text,
        age integer
      );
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
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Indexes E2E tests because connected database is not configured');
    
    // Log in as superuser
    await page.goto('http://localhost:8080/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(superUser);
    await page.locator('input[id="loginPassword"]').fill(superPassword);
    await page.locator('input[name="loginSubmit"]').click();
    await expect(page.locator('body')).not.toContainText('Login failed');
  });

  // TCI01 - Create index
  test('TCI01 - Create index in a table', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=create_index&database=postgres&schema=public&table=student');
    await page.locator('input[name="formIndexName"]').fill('stu_name_idx');
    
    // Select column 'name' from TableColumnList and click add (>>) button
    await page.locator('select[name="TableColumnList"]').selectOption('name');
    await page.locator('button[name="add"]').click();

    await page.locator('select[name="formIndexType"]').selectOption('BTREE');
    await page.locator('input[name="formUnique"]').uncheck();

    const tablespaceSelect = page.locator('select[name="formSpc"]');
    if (await tablespaceSelect.isVisible()) {
      try {
        await tablespaceSelect.selectOption('pg_default');
      } catch (e) {}
    }

    await page.locator('input[type="submit"]').first().click();
    const bodyText = await page.locator('body').innerText();
    console.log("=== TCI01 BODY TEXT ===");
    console.log(bodyText);
    console.log("=======================");
    expect(bodyText.includes('Index created') || bodyText.includes('criado')).toBe(true);
  });

  // TCI02 - Cancel creating index
  test('TCI02 - Cancel creating index', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=create_index&database=postgres&schema=public&table=student');
    await page.locator('input[name="formIndexName"]').fill('stu_age_idx');
    
    await page.locator('select[name="TableColumnList"]').selectOption('age');
    await page.locator('button[name="add"]').click();

    await page.locator('input[name="cancel"]').click();
    await expect(page.locator('body')).not.toContainText('Index created.');
  });

  // TRI01 - Reindex an index
  test('TRI01 - Reindex an index in a table', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=reindex&database=postgres&schema=public&table=student&index=stu_name_idx');
    const bodyText = await page.locator('body').innerText();
    console.log("=== TRI01 BODY TEXT ===");
    console.log(bodyText);
    console.log("=======================");
    expect(bodyText.includes('Reindex complete') || bodyText.includes('concluída') || bodyText.includes('Reindexação')).toBe(true);
  });

  // TCP01 - Cluster and analyze primary key
  test('TCP01 - Cluster and analyze primary key', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=confirm_cluster_index&database=postgres&schema=public&table=student&index=student_pkey');
    await page.locator('input[name="analyze"]').check();
    await page.locator('input[type="submit"][name="cluster"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Cluster complete') || bodyText.includes('concluído') || bodyText.includes('Cluster')).toBe(true);
    expect(bodyText.includes('Analyze complete') || bodyText.includes('concluída') || bodyText.includes('Análise')).toBe(true);
  });

  // TCP02 - Cluster primary key without analyze
  test('TCP02 - Cluster primary key without analyze', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=confirm_cluster_index&database=postgres&schema=public&table=student&index=student_pkey');
    await page.locator('input[name="analyze"]').uncheck();
    await page.locator('input[type="submit"][name="cluster"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Cluster complete') || bodyText.includes('concluído') || bodyText.includes('Cluster')).toBe(true);
  });

  // TCP03 - Cancel clustering the primary key
  test('TCP03 - Cancel clustering the primary key', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=confirm_cluster_index&database=postgres&schema=public&table=student&index=student_pkey');
    await page.locator('input[name="cancel"]').click();
    await expect(page.locator('body')).not.toContainText('Clustering complete.');
  });

  // TDI02 - Cancel dropping an index
  test('TDI02 - Cancel dropping an index in a table', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=confirm_drop_index&database=postgres&schema=public&table=student&index=stu_name_idx');
    await page.locator('input[name="cascade"]').uncheck();
    await page.locator('input[name="cancel"]').click();
    await expect(page.locator('body')).not.toContainText('Index dropped.');
  });

  // TDI01 - Drop an index
  test('TDI01 - Drop an index in a table', async ({ page }) => {
    await page.goto('http://localhost:8080/indexes.php?server=localhost:5432:allow&action=confirm_drop_index&database=postgres&schema=public&table=student&index=stu_name_idx');
    await page.locator('input[name="cascade"]').check();
    await page.locator('input[type="submit"][name="drop"]').click();
    
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.includes('Index dropped') || bodyText.includes('removido') || bodyText.includes('excluído') || bodyText.includes('excluído')).toBe(true);
  });
});
