import { test, expect } from '@playwright/test';
import { setupApiMocks } from './helpers/mockApi';

test.describe('Transaction Management UI & Functions', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page, { loggedIn: true });
  });

  test('should render Add Transaction page and toggle between Expense, Income, and Transfer', async ({ page }) => {
    await page.goto('/#/add');

    // Page title
    await expect(page.getByRole('heading', { name: /New Transaction/i })).toBeVisible();

    // Type toggles
    const expenseBtn = page.getByRole('button', { name: 'Expense', exact: true });
    const incomeBtn = page.getByRole('button', { name: 'Income', exact: true });
    const transferBtn = page.getByRole('button', { name: 'Transfer', exact: true });

    await expect(expenseBtn).toBeVisible();
    await expect(incomeBtn).toBeVisible();
    await expect(transferBtn).toBeVisible();

    // Switch to Income
    await incomeBtn.click();
    await expect(page.getByRole('button', { name: 'Salary', exact: true })).toBeVisible();

    // Switch to Transfer
    await transferBtn.click();
    await expect(page.locator('label:has-text("Transfer From")')).toBeVisible();

    // Switch back to Expense
    await expenseBtn.click();
    await expect(page.getByRole('button', { name: 'Food' })).toBeVisible();
  });

  test('one account is called Bank everywhere, and transfers offer no second Bank', async ({ page }) => {
    await page.goto('/#/add');
    const options = (select) => select.locator('option').evaluateAll(os => os.map(o => ({ value: o.value, label: o.textContent })));

    // Paid using / received in: Net Banking is shown as Bank; the stored value is unchanged.
    for (const type of ['Expense', 'Income']) {
      await page.getByRole('button', { name: type, exact: true }).click();
      const list = await options(page.locator('select').first());
      expect(list.map(o => o.label)).toEqual(['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Bank', 'Other']);
      expect(list.find(o => o.label === 'Bank').value).toBe('Net Banking');
    }

    // Transfers: "Bank" always means the same balance as above; the old Bank value (the UPI
    // balance) is not offered twice.
    await page.getByRole('button', { name: 'Transfer', exact: true }).click();
    for (const select of [page.locator('select').first(), page.locator('select').nth(1)]) {
      const list = await options(select);
      expect(list.filter(o => o.label === 'Bank')).toEqual([{ value: 'Net Banking', label: 'Bank' }]);
      expect(list.filter(o => o.label === 'UPI')).toHaveLength(1);
    }
  });

  test('should fill out and submit a new expense transaction', async ({ page }) => {
    // Navigate from dashboard so browser history exists for navigate(-1)
    await page.goto('/#/');
    const aside = page.locator('aside.sidebar');
    await aside.getByRole('button', { name: 'Add Transaction' }).click();
    await expect(page).toHaveURL(/#\/add/);

    // Enter amount
    const amountInput = page.locator('input[type="number"]');
    await amountInput.fill('450');

    // Enter title
    const titleInput = page.locator('input[placeholder*="Lunch"]');
    await expect(titleInput).toBeVisible();
    await titleInput.fill('Starbucks Coffee');

    // Select category Food
    const foodCategory = page.getByRole('button', { name: 'Food' });
    if (await foodCategory.isVisible()) {
      await foodCategory.click();
    }

    // Submit form
    const submitBtn = page.locator('button[type="submit"]');
    await expect(submitBtn).toBeVisible();
    await submitBtn.click();

    // Expect return back to Dashboard
    await expect(page).toHaveURL(/#\/?$/);
    await expect(page.locator('text=Total Balance').first()).toBeVisible();
  });

  test('history labels a transaction paid via Other as Other, not its internal account', async ({ page }) => {
    const otherEntry = {
      id: 'exp_other',
      title: 'Paid via other',
      amount: 218,
      category: 'Other',
      type: 'expense',
      accountType: 'UPI',
      paymentMethod: 'Other',
      expenseDate: new Date().toISOString(),
    };
    // Registered after the shared mocks, so it takes precedence for the list request only.
    await page.route((url) => url.pathname === '/api/expenses', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ expenses: [otherEntry], currentPage: 1, totalPages: 1, totalCount: 1 }),
    }));

    await page.goto('/#/history');
    const card = page.locator('div', { hasText: 'Paid via other' }).filter({ hasText: '218' }).last();
    await expect(card).toBeVisible();
    await expect(card.getByText('Other', { exact: true }).last()).toBeVisible();
    await expect(card.getByText('UPI', { exact: true })).toHaveCount(0);
  });

  test('history shows Net Banking entries as Bank', async ({ page }) => {
    const entry = { id: 'exp_nb', title: 'Electricity bill', amount: 1340, category: 'Bills', type: 'expense',
      accountType: 'Net Banking', paymentMethod: 'Net Banking', expenseDate: new Date().toISOString() };
    await page.route((url) => url.pathname === '/api/expenses', (route) => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ expenses: [entry], currentPage: 1, totalPages: 1, totalCount: 1 }),
    }));
    await page.goto('/#/history');
    const card = page.locator('div', { hasText: 'Electricity bill' }).filter({ hasText: '1,340' }).last();
    await expect(card.getByText('Bank', { exact: true })).toBeVisible();
    await expect(card.getByText('Net Banking', { exact: true })).toHaveCount(0);
  });

  test('an old transfer saved from "Bank" opens as UPI, the balance it always moved', async ({ page }) => {
    const transfer = { id: 'tr_old', title: 'Transfer Bank to Cash', amount: 500, category: 'Transfer', type: 'transfer',
      accountType: 'Bank', paymentMethod: 'Bank', fromAccountType: 'Bank', toAccountType: 'Cash', expenseDate: new Date().toISOString() };
    let saved = null;
    await page.route((url) => url.pathname === '/api/expenses/tr_old', (route) => {
      if (route.request().method() === 'PUT') {
        saved = route.request().postDataJSON();
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, expense: { ...transfer, ...saved } }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ expense: transfer }) });
    });
    await page.goto('/#/edit/tr_old');
    await expect(page.locator('select').first()).toHaveValue('UPI');
    await expect(page.locator('select').nth(1)).toHaveValue('Cash');
    await page.locator('button[type="submit"]').click();
    await expect.poll(() => saved).not.toBeNull();
    expect(saved).toMatchObject({ fromAccountType: 'UPI', toAccountType: 'Cash', title: 'Transfer UPI to Cash' });
  });

  test('should view history and search transactions', async ({ page }) => {
    await page.goto('/#/history');

    // Check search input
    const searchInput = page.locator('input[placeholder*="Search"]');
    await expect(searchInput).toBeVisible();

    // Existing mock items should render
    await expect(page.locator('text=Grocery Shopping').first()).toBeVisible();
    await expect(page.locator('text=Monthly Salary').first()).toBeVisible();

    // Type in search
    await searchInput.fill('Grocery');
    await expect(searchInput).toHaveValue('Grocery');
  });
});
