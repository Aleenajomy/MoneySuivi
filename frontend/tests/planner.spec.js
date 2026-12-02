import { test, expect } from '@playwright/test';
import { setupApiMocks } from './helpers/mockApi';
import { setupPlannerMock } from './helpers/plannerMock';

const now = new Date();
const thisMonth = { year: now.getFullYear(), month: now.getMonth() + 1 };

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const field = (scope, name) => scope.getByRole('spinbutton', { name: new RegExp(`^${escape(name)}`) });
const setAmount = async (scope, name, value) => {
  const input = field(scope, name);
  await input.fill(String(value));
  await input.press('Enter');
};
const noMoneyTouched = (mock) => {
  expect(mock.moneyWrites).toEqual([]);
  expect(mock.otherPlannerCalls).toEqual([]);
};
const quickStart = async (page, income) => {
  await page.getByLabel('Monthly take-home pay').fill(String(income));
  await page.getByRole('button', { name: 'Suggest my plan' }).click();
  await expect(page.getByTestId('plan-summary')).toBeVisible();
};
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

test.describe('Salary Planner', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupApiMocks(page, { loggedIn: true });
  });

  test('opens from the bottom nav and offers a one-step plan for a new month', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/');
    await page.locator('nav[aria-label="Mobile Bottom Navigation"]').getByRole('button', { name: 'Plan' }).click();
    await expect(page).toHaveURL(/#\/planner$/);
    await expect(page.getByTestId('quick-start')).toBeVisible();
    await expect(page.getByText('Your EMIs (₹4,100 a month) are added as must-pay first.')).toBeVisible();

    await page.getByRole('button', { name: 'Suggest my plan' }).click();
    await expect(page.getByRole('alert')).toContainText('Take-home pay');
    expect(mock.requests.filter(r => r.path === '/money-plan/setup')).toEqual([]);
  });

  test('quick start builds a 50 / 20 / 30 plan with EMIs first and an emergency fund goal', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/planner');
    await quickStart(page, 50000);

    await expect(page.getByTestId('total-INCOME')).toHaveText('₹50,000');
    await expect(page.getByTestId('total-NEEDS')).toHaveText('₹24,800');
    await expect(page.getByTestId('total-SAVE')).toHaveText('₹10,000');
    await expect(page.getByTestId('total-WANTS')).toHaveText('₹14,900');
    await expect(page.getByTestId('left-over')).toHaveText('₹300');
    await expect(field(page.getByTestId('step-NEEDS'), 'EMI')).toHaveValue('4100');
    await expect(page.getByTestId('step-SAVE')).toContainText('Mutual fund (SIP)');

    const checks = page.getByTestId('health-check');
    await expect(checks).toContainText('You save 20% of your income. Great');
    await expect(checks).toContainText('EMIs take 8% of income');
    await expect(checks.locator('li', { hasText: 'emergency fund covers 0 of 6 months' })).toHaveAttribute('data-status', 'bad');

    const goal = page.getByTestId('goal').filter({ hasText: 'Emergency fund' });
    await expect(goal).toContainText('₹0 of ₹1,48,800');
    await goal.getByRole('button', { name: 'Edit Emergency fund' }).click();
    await expect(page.getByRole('button', { name: 'Delete goal' })).toHaveCount(0);
    noMoneyTouched(mock);
  });

  test('editing an amount in place updates the totals, and over-planning shows how much', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/planner');
    await quickStart(page, 50000);

    await setAmount(page.getByTestId('step-WANTS'), 'Shopping', 6300);
    await expect(page.getByTestId('total-WANTS')).toHaveText('₹15,200');
    await expect(page.getByTestId('left-over')).toHaveText('₹0');
    await expect(page.getByText('Every rupee has a job. Well planned.')).toBeVisible();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();

    await setAmount(page.getByTestId('step-WANTS'), 'Travel', 5000);
    await expect(page.getByTestId('left-over')).toHaveText('−₹1,300');
    await expect(page.getByRole('heading', { name: 'Planned more than you earn' })).toBeVisible();

    await setAmount(page.getByTestId('step-WANTS'), 'Travel', '12.345');
    await expect(page.getByRole('alert')).toBeVisible();
    expect(mock.requests.filter(r => r.method === 'PUT' && r.body.amount === '12.345')).toEqual([]);
    noMoneyTouched(mock);
  });

  test('a blank plan is filled from suggestion chips, including an investment and a new goal', async ({ page }) => {
    const mock = await setupPlannerMock(page, { emiTrackerTotal: 0 });
    await page.goto('/#/planner');
    await page.getByRole('button', { name: /Start blank/ }).click();
    await expect(page.getByTestId('plan-summary')).toBeVisible();
    await expect(page.getByTestId('step-INCOME')).toContainText('Nothing here yet.');

    await page.getByTestId('step-INCOME').getByRole('button', { name: 'Salary' }).click();
    await page.getByLabel('Amount per month').fill('40000');
    await page.getByRole('button', { name: 'Add line' }).click();
    await expect(page.getByTestId('total-INCOME')).toHaveText('₹40,000');

    await page.getByTestId('step-SAVE').getByRole('button', { name: 'Index fund' }).click();
    await page.getByLabel('Amount per month').fill('2000');
    await page.getByRole('button', { name: 'Add line' }).click();
    await expect(page.getByTestId('step-SAVE')).toContainText('Index fund');
    expect(mock.requests.find(r => r.path === '/money-plan/lines' && r.body.name === 'Index fund').body)
      .toMatchObject({ kind: 'INVESTMENT', investType: 'INDEX_FUND', amount: '2000' });

    await page.getByTestId('step-SAVE').getByRole('button', { name: 'Other' }).click();
    await page.getByLabel('Name').fill('New phone');
    await page.getByLabel('Amount per month').fill('5000');
    await page.getByText('Saving for a goal').click();
    await page.getByRole('button', { name: 'Add line' }).click();
    await expect(page.getByText('Target is required')).toBeVisible();
    await page.getByLabel('Target').fill('60000');
    await page.getByRole('button', { name: 'Add line' }).click();

    await expect(page.getByTestId('total-SAVE')).toHaveText('₹7,000');
    const goal = page.getByTestId('goal').filter({ hasText: 'New phone' });
    await expect(goal).toContainText('₹0 of ₹60,000');
    await expect(goal).toContainText('This month plans ₹5,000.');
    const created = mock.requests.find(r => r.path === '/money-plan/lines' && r.body.name === 'New phone').body;
    expect(created.goalId).toBe(mock.goals.find(g => g.name === 'New phone').id);
    noMoneyTouched(mock);
  });

  test('a line can be renamed, marked as an EMI and removed', async ({ page }) => {
    const mock = await setupPlannerMock(page, { emiTrackerTotal: 0 });
    await page.goto('/#/planner');
    await quickStart(page, 30000);
    const needs = page.getByTestId('step-NEEDS');

    await needs.getByRole('button', { name: 'Edit Bills & utilities' }).click();
    await page.getByLabel('Name').fill('Car loan');
    await page.getByText('This is a loan EMI').click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(needs).toContainText('Car loan');
    await expect(page.getByTestId('health-check')).toContainText('EMIs take');

    await needs.getByRole('button', { name: 'Edit Car loan' }).click();
    await page.getByRole('button', { name: 'Remove line' }).click();
    await page.getByRole('dialog', { name: 'Remove this line?' }).getByRole('button', { name: 'Remove' }).click();
    await expect(needs).not.toContainText('Car loan');
    noMoneyTouched(mock);
  });

  test('offers the Loans & EMIs total when the plan’s EMI differs', async ({ page }) => {
    const mock = await setupPlannerMock(page, { emiTrackerTotal: 4100 });
    await page.goto('/#/planner');
    await page.getByRole('button', { name: /Start blank/ }).click();
    await page.getByTestId('use-emi-total').click();
    await expect(field(page.getByTestId('step-NEEDS'), 'EMI')).toHaveValue('4100');
    await expect(page.getByTestId('use-emi-total')).toHaveCount(0);

    await setAmount(page.getByTestId('step-NEEDS'), 'EMI', 3000);
    await page.getByTestId('use-emi-total').click();
    await expect(field(page.getByTestId('step-NEEDS'), 'EMI')).toHaveValue('4100');
    await expect(page.getByTestId('step-NEEDS').getByRole('spinbutton')).toHaveCount(1);
    noMoneyTouched(mock);
  });

  test('copies an older-style plan into the new steps', async ({ page }) => {
    const mock = await setupPlannerMock(page, {
      olderPlans: {
        [`${thisMonth.year}-${thisMonth.month}`]: [
          { step: 'INCOME', name: 'Salary', amount: 30000 },
          { step: 'NEEDS', name: 'Room rent', amount: 8000 },
          { step: 'SAVE', name: 'Savings', amount: 5000 },
        ],
      },
    });
    await page.goto('/#/planner');
    await page.getByRole('button', { name: /Copy .*Your earlier plan/ }).click();
    await expect(page.getByTestId('total-INCOME')).toHaveText('₹30,000');
    await expect(field(page.getByTestId('step-NEEDS'), 'Room rent')).toHaveValue('8000');
    await expect(page.getByTestId('left-over')).toHaveText('₹17,000');
    noMoneyTouched(mock);
  });

  test('goals: create, record saved amounts, and see the monthly need', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/planner');
    await quickStart(page, 50000);

    await page.getByRole('button', { name: 'New goal' }).click();
    await page.getByLabel('Name').fill('Trip to Goa');
    await page.getByLabel('Target').fill('30000');
    await page.getByLabel('By (optional)').fill(`${thisMonth.year + 1}-06-01`);
    await page.getByRole('button', { name: 'Save goal' }).click();

    const goal = page.getByTestId('goal').filter({ hasText: 'Trip to Goa' });
    await expect(goal).toContainText('Needs ₹5,000 a month; this month plans ₹0.');
    await goal.getByRole('button', { name: 'Update saved' }).click();
    await page.getByLabel('Amount').fill('6000');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(goal).toContainText('₹6,000 of ₹30,000');
    expect(mock.requests.find(r => /contributions$/.test(r.path)).body).toMatchObject({ amount: '6000', type: 'CONTRIBUTION' });

    await goal.getByRole('button', { name: 'Edit Trip to Goa' }).click();
    await page.getByRole('button', { name: 'Delete goal' }).click();
    await page.getByRole('dialog', { name: 'Delete this goal?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(goal).toHaveCount(0);
    noMoneyTouched(mock);
  });

  test('a goal can be fully edited: saved so far and the monthly amount included', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/planner');
    await quickStart(page, 50000);

    const goal = page.getByTestId('goal').filter({ hasText: 'Emergency fund' });
    await goal.getByRole('button', { name: 'Edit Emergency fund' }).click();
    await expect(page.getByLabel('Put in each month')).toHaveValue('5000');
    await page.getByLabel('Saved so far').fill('12000');
    await page.getByLabel('Put in each month').fill('6000');
    await page.getByRole('button', { name: 'Save goal' }).click();

    await expect(goal).toContainText('₹12,000 of');
    await expect(field(page.getByTestId('step-SAVE'), 'Emergency fund')).toHaveValue('6000');
    await expect(page.getByTestId('total-SAVE')).toHaveText('₹11,000');
    const contributions = () => mock.requests.filter(r => /contributions$/.test(r.path)).map(r => r.body);
    expect(contributions()).toEqual([expect.objectContaining({ type: 'CONTRIBUTION', amount: '12000' })]);

    // Lowering "saved so far" records a withdrawal for the difference, never a negative entry.
    await goal.getByRole('button', { name: 'Edit Emergency fund' }).click();
    await page.getByLabel('Saved so far').fill('10000.50');
    await page.getByRole('button', { name: 'Save goal' }).click();
    await expect(goal).toContainText('₹10,000.50 of');
    expect(contributions()[1]).toMatchObject({ type: 'WITHDRAWAL', amount: '1999.50' });

    // Bad input keeps the form open and saves nothing.
    await goal.getByRole('button', { name: 'Edit Emergency fund' }).click();
    await page.getByLabel('Put in each month').fill('12.345');
    await page.getByRole('button', { name: 'Save goal' }).click();
    await expect(page.getByRole('alert')).toContainText('Monthly amount');
    expect(contributions()).toHaveLength(2);
    noMoneyTouched(mock);
  });

  test('a new goal can start with an amount saved and a monthly amount, which adds its plan line', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/planner');
    await quickStart(page, 50000);

    await page.getByRole('button', { name: 'New goal' }).click();
    await page.getByLabel('Name').fill('New bike');
    await page.getByLabel('Target').fill('80000');
    await page.getByLabel('Saved so far').fill('3000');
    await page.getByLabel('Put in each month').fill('1500');
    await page.getByRole('button', { name: 'Save goal' }).click();

    const goal = page.getByTestId('goal').filter({ hasText: 'New bike' });
    await expect(goal).toContainText('₹3,000 of ₹80,000');
    await expect(field(page.getByTestId('step-SAVE'), 'New bike')).toHaveValue('1500');
    const line = mock.requests.find(r => r.path === '/money-plan/lines' && r.body.name === 'New bike').body;
    expect(line).toMatchObject({ kind: 'GOAL', amount: '1500', goalId: mock.goals.find(g => g.name === 'New bike').id });
    noMoneyTouched(mock);
  });

  test('starting the month again clears lines but keeps goals', async ({ page }) => {
    const mock = await setupPlannerMock(page);
    await page.goto('/#/planner');
    await quickStart(page, 50000);
    await page.getByRole('button', { name: 'Start this month again' }).click();
    await page.getByRole('dialog', { name: 'Start this month again?' }).getByRole('button', { name: 'Clear plan' }).click();
    await expect(page.getByTestId('quick-start')).toBeVisible();
    expect(mock.goals.map(g => g.kind)).toEqual(['EMERGENCY']);
    noMoneyTouched(mock);
  });

  test('shows a loading state, then recovers from an API error with Try again', async ({ page }) => {
    const mock = await setupPlannerMock(page, { failLoad: true, loadDelayMs: 1500 });
    await page.goto('/#/planner');
    await expect(page.getByLabel('Loading planner')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('Could not load');
    mock.failLoad = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('quick-start')).toBeVisible();
  });

  for (const vp of [{ width: 320, height: 640 }, { width: 1280, height: 800 }]) {
    test(`has no horizontal overflow at ${vp.width}px, even over budget`, async ({ page }) => {
      await page.setViewportSize(vp);
      await setupPlannerMock(page);
      await page.goto('/#/planner');
      await expect(page.getByTestId('quick-start')).toBeVisible();
      expect(await overflows(page)).toBe(false);
      await quickStart(page, 50000);
      expect(await overflows(page)).toBe(false);
      await setAmount(page.getByTestId('step-WANTS'), 'Shopping', 99999999);
      await expect(page.getByTestId('left-over')).toContainText('−₹');
      expect(await overflows(page)).toBe(false);
    });
  }
});
