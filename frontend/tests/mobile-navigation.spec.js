import { test, expect } from '@playwright/test';
import { setupApiMocks } from './helpers/mockApi';

const nav = (page) => page.locator('nav[aria-label="Mobile Bottom Navigation"]');

test.describe('Mobile Bottom Navigation UI', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupApiMocks(page, { loggedIn: true });
    await page.goto('/#/');
    await page.waitForLoadState('networkidle');
  });

  test('shows Home, History, Add, Plan and More in that order', async ({ page }) => {
    const buttons = nav(page).getByRole('button');
    await expect(buttons).toHaveCount(5);
    const names = await buttons.evaluateAll(btns => btns.map(b => b.getAttribute('aria-label') || b.textContent.trim()));
    expect(names).toEqual(['Home', 'History', 'Add Transaction', 'Plan', 'More']);
  });

  test('the centre Add button opens a new transaction', async ({ page }) => {
    await nav(page).getByRole('button', { name: 'Add Transaction' }).click();
    await expect(page).toHaveURL(/#\/add/);
    await expect(nav(page).getByRole('button', { name: 'Add Transaction' })).toHaveAttribute('aria-current', 'page');
  });

  test('highlights the current tab as you move between them', async ({ page }) => {
    const home = nav(page).getByRole('button', { name: 'Home' });
    const history = nav(page).getByRole('button', { name: 'History' });
    const plan = nav(page).getByRole('button', { name: 'Plan' });
    await expect(home).toHaveAttribute('aria-current', 'page');

    await history.click();
    await expect(page).toHaveURL(/#\/history/);
    await expect(history).toHaveAttribute('aria-current', 'page');
    await expect(home).not.toHaveAttribute('aria-current', 'page');

    await plan.click();
    await expect(page).toHaveURL(/#\/planner/);
    await expect(plan).toHaveAttribute('aria-current', 'page');
  });

  test('More lists every other page, grouped, and closes with Escape', async ({ page }) => {
    const more = nav(page).getByRole('button', { name: 'More' });
    await more.click();
    const sheet = page.getByRole('dialog', { name: 'More' });
    await expect(sheet).toBeVisible();
    for (const group of ['Plan & save', 'Pay & track', 'Account']) await expect(sheet.getByRole('heading', { name: group })).toBeVisible();
    for (const name of ['Budgets', 'Net Worth', 'Loans & EMIs', 'Recurring', 'Lend & Borrow', 'Analytics', 'Alerts', 'Profile']) {
      await expect(sheet.getByRole('button', { name: new RegExp(`^${name.replace('&', '\\&')}`) })).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);

    await more.click();
    await sheet.getByRole('button', { name: /^Loans & EMIs/ }).click();
    await expect(page).toHaveURL(/#\/emis/);
    await expect(sheet).toHaveCount(0);
    await expect(more).toHaveAttribute('aria-current', 'page');
  });

  test('every tab is at least 44px tall', async ({ page }) => {
    const boxes = await nav(page).getByRole('button').evaluateAll(btns => btns.map(b => b.getBoundingClientRect().height));
    for (const h of boxes) expect(h).toBeGreaterThanOrEqual(44);
  });

  const viewports = [
    { width: 320, height: 568 }, { width: 360, height: 800 }, { width: 375, height: 667 }, { width: 390, height: 844 },
    { width: 412, height: 915 }, { width: 430, height: 932 }, { width: 844, height: 390 },
  ];
  for (const vp of viewports) {
    test(`fits on one line without overflow at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await expect(nav(page)).toBeVisible();
      for (const name of ['Home', 'History', 'Plan', 'More']) {
        const box = await nav(page).getByRole('button', { name }).locator('span').last().boundingBox();
        expect(box.height).toBeLessThan(22);
        expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    });
  }

  test('desktop (>=1024px) shows the grouped sidebar and hides the tab bar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(nav(page)).not.toBeVisible();
    const sidebar = page.locator('aside.sidebar');
    await expect(sidebar).toBeVisible();
    for (const group of ['Plan & save', 'Pay & track', 'Account']) await expect(sidebar.getByText(group, { exact: true })).toBeVisible();
  });
});
