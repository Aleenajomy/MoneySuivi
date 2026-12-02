import { test, expect } from '@playwright/test';
import { setupApiMocks } from './helpers/mockApi';

// Bugs found in the 2026-12-02 audit; each test reproduces the original failure.
test.describe('Audit regressions', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page, { loggedIn: true });
  });

  test('History search keeps every letter typed', async ({ page }) => {
    await page.goto('/#/history');
    const search = page.locator('input[placeholder*="Search"]').first();
    await search.click();
    await search.pressSequentially('chai', { delay: 80 });
    await expect(search).toHaveValue('chai');
    await expect(search).toBeFocused();
  });

  test('tapping outside the delete dialog closes it without opening Edit', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/history');
    await page.getByRole('button', { name: 'Delete Grocery Shopping' }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete Transaction?' });
    await expect(dialog).toBeVisible();
    await dialog.click({ position: { x: 10, y: 10 } });
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/#\/history$/);
  });

  test('an unknown page shows Page not found with a way home', async ({ page }) => {
    await page.goto('/#/does-not-exist');
    await expect(page.getByText('Page not found')).toBeVisible();
    await page.getByRole('button', { name: 'Go to Home' }).click();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('editing a transaction that does not exist says so instead of showing an empty form', async ({ page }) => {
    await page.route('**/api/expenses/missing-id', route => route.fulfill({
      status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Expense not found' }),
    }));
    await page.goto('/#/edit/missing-id');
    await expect(page.getByText('Transaction not found')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Update Transaction' })).toHaveCount(0);
  });

  test('switching Expense → Income → Expense does not keep the generated income title', async ({ page }) => {
    await page.goto('/#/add');
    await page.getByPlaceholder('e.g. Lunch, Rent, Grocery').fill('Lunch');
    await page.getByRole('button', { name: 'Income', exact: true }).click();
    await page.getByRole('button', { name: 'Expense', exact: true }).click();
    // The typed expense title was replaced by the generated "Salary"; it must not come back as the title.
    await expect(page.getByPlaceholder('e.g. Lunch, Rent, Grocery')).toHaveValue('');
  });
});
