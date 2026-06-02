import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

test.describe('Server Groups Management (SCG, SAG, SRG, SDG)', () => {
  const groupName = 'testgroup';
  const memberUser1 = 'member_user1';
  const memberUser2 = 'member_user2';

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

    // Clean up from previous potential aborted runs and set up users
    await page.goto('http://localhost:8080/database.php?server=localhost:5432:allow&database=postgres&subject=database&action=sql');
    const sql = `
      DROP ROLE IF EXISTS ${groupName};
      DROP ROLE IF EXISTS ${memberUser1};
      DROP ROLE IF EXISTS ${memberUser2};
      CREATE ROLE ${memberUser1} WITH LOGIN PASSWORD '123456';
      CREATE ROLE ${memberUser2} WITH LOGIN PASSWORD '123456';
    `;
    await page.locator('textarea[name="query"]').fill(sql);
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
    const sql = `
      DROP ROLE IF EXISTS ${groupName};
      DROP ROLE IF EXISTS ${memberUser1};
      DROP ROLE IF EXISTS ${memberUser2};
    `;
    await page.locator('textarea[name="query"]').fill(sql);
    await page.locator('input[type="submit"]').click();
    await page.close();
  });

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Server Groups E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // SCG01 - Create group
  test('SCG01 - Create server group', async ({ page }) => {
    await page.goto('/groups.php?server=localhost:5432:allow');
    await page.getByRole('link', { name: 'Create group' }).click();

    await page.locator('input[name="name"]').fill(groupName);
    
    // Select members
    await page.locator('select[name="members[]"]').selectOption([memberUser1, memberUser2]);

    // Submit
    await page.locator('input[type="submit"]').click();
    await expect(page.locator('body')).toContainText('Group created.');
    await expect(page.locator('body')).toContainText(groupName);
  });

  // SAG01 - Add users to group
  test('SAG01 - Add users to server group', async ({ page }) => {
    await page.goto(`/groups.php?action=properties&group=${groupName}&server=localhost:5432:allow`);

    const username = process.env.DB_SUPER_USER || 'postgres';
    await page.locator('select[name="user"]').selectOption(username);
    await page.locator('input[type="submit"][name="add"]').click();

    // Verify group members are all visible
    await expect(page.locator('body')).toContainText(username);
    await expect(page.locator('body')).toContainText(memberUser1);
    await expect(page.locator('body')).toContainText(memberUser2);
  });

  // SRG01 - Remove users from group
  test('SRG01 - Remove users from server group', async ({ page }) => {
    await page.goto(`/groups.php?action=properties&group=${groupName}&server=localhost:5432:allow`);

    // Target the specific row for memberUser1 and click Drop link
    await page.locator(`tr:has-text("${memberUser1}")`).locator('a', { hasText: 'Drop' }).click();

    // Confirm Drop
    await page.locator('input[type="submit"][name="drop"]').click();
    await expect(page.locator('body')).toContainText('Member dropped.');
  });

  // SDG01 - Drop group
  test('SDG01 - Drop server group', async ({ page }) => {
    await page.goto(`/groups.php?server=localhost:5432:allow&action=confirm_drop&group=${groupName}`);

    // Confirm Drop Group
    await page.locator('input[type="submit"][name="drop"]').click();
    await expect(page.locator('body')).toContainText('Group dropped.');
    await expect(page.locator('body')).not.toContainText(groupName);
  });
});
