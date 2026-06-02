import { test, expect } from '@playwright/test';

test.describe('Database Languages (DLD)', () => {

  test.beforeEach(async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping Languages E2E tests because connected database is not configured');

    const username = process.env.DB_SUPER_USER || 'postgres';
    const password = process.env.DB_SUPER_PASSWORD || '';

    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();
  });

  // DLD001 - Show Languages Page
  test('DLD001 - Show procedural languages list', async ({ page }) => {
    await page.goto('/languages.php?server=localhost:5432:allow&database=postgres&subject=database');
    
    // Assert title/header contains "Languages"
    await expect(page.locator('body')).toContainText('Languages');
    
    // Assert typical procedural languages are present (plpgsql or sql)
    const bodyText = await page.locator('body').innerText();
    const hasPlpgsql = bodyText.includes('plpgsql');
    const hasSql = bodyText.includes('sql');
    
    expect(hasPlpgsql || hasSql).toBe(true);
  });
});
