import { test, expect } from '@playwright/test';

test.describe('Security & Authentication (CSM)', () => {

  test.beforeEach(async ({ page }) => {
    // Navigate to the login screen. Every E2E test runs against a clean state.
    // The server query parameter is normally '0' or configured via query string.
    await page.goto('/login.php?server=localhost:5432:allow&subject=server');
  });

  test('CSM01 - Extra login security is disabled; postgres login is allowed', async ({ page }) => {
    // extra_login_security = false: 'postgres' is NOT blocked by phpPgAdmin.
    await page.locator('input[name="loginUsername"]').fill('postgres');
    await page.locator('input[id="loginPassword"]').fill('qwe123');
    await page.locator('input[name="loginSubmit"]').click();

    await expect(page.locator('body')).not.toContainText('Login disallowed for security reasons.');
    await expect(page.locator('body')).not.toContainText('Login failed');
  });

  test('CSM02 - Invalid username or password should fail', async ({ page }) => {
    // Try to login with invalid username
    await page.locator('input[name="loginUsername"]').fill('invalidusername');
    await page.locator('input[id="loginPassword"]').fill('invalidpassword');
    await page.locator('input[name="loginSubmit"]').click();

    // Verify login failed — check login form is still visible (language-agnostic)
    await expect(page.locator('input[name="loginUsername"]')).toBeVisible();
    // Also verify no successful login indicators
    await expect(page.locator('body')).not.toContainText('Logout');
  });

  test('CSM03 - Account password update validation', async ({ page }) => {
    test.skip(!process.env.RUN_E2E_CONNECTED, 'Skipping CSM03 because connected database is not configured (set RUN_E2E_CONNECTED=true to run)');

    const username = process.env.DB_USER || 'ppatests_guest';
    const password = process.env.DB_PASSWORD || 'guest';

    // In standard environments, we fill in credentials and log in:
    await page.locator('input[name="loginUsername"]').fill(username);
    await page.locator('input[id="loginPassword"]').fill(password);
    await page.locator('input[name="loginSubmit"]').click();

    // Verify login success (body should not contain 'Login failed')
    await expect(page.locator('body')).not.toContainText('Login failed');

    // Turn to account page
    await page.goto(`/users.php?server=localhost:5432:allow&action=account`);

    // Click "Change password" link
    await page.getByRole('link', { name: 'Change password' }).click();

    // Verify password change form fields are present
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('input[name="confirm"]')).toBeVisible();

    // Enter mismatching confirmation password
    await page.locator('input[name="password"]').fill('newpassword');
    await page.locator('input[name="confirm"]').fill('mismatch');
    await page.locator('input[name="ok"]').click();

    // Verify confirmation error
    await expect(page.locator('body')).toContainText('Password does not match confirmation.');
  });
});
