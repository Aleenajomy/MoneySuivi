// The money plan: Income -> Must-pay -> Save & invest -> Lifestyle -> left over. Planning only:
// balances, History, EMIs, EMI payments, Lend/Borrow and Net Worth never change.
const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, prisma, resetDb, createUser, auth } = require('../helpers/setup');
const { currentPeriod } = require('../../services/plannerService');

beforeEach(resetDb);
after(() => prisma.$disconnect());

const now = currentPeriod();
const shift = ({ year, month }, by) => {
  const i = year * 12 + (month - 1) + by;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
};
const prev = shift(now, -1);
const next = shift(now, 1);
const iso = ({ year, month }, day = 5) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const api = (user) => {
  const c = {
    get: (url) => request(app).get(url).set(auth(user)),
    post: (url, body = {}) => request(app).post(url).set(auth(user)).send(body),
    put: (url, body = {}) => request(app).put(url).set(auth(user)).send(body),
    del: (url) => request(app).delete(url).set(auth(user)),
  };
  return {
    ...c,
    get: (period) => c.get(`/api/planner/money-plan?year=${period.year}&month=${period.month}`),
    setUp: (period, mode, income) => c.post('/api/planner/money-plan/setup', { ...period, mode, ...(income !== undefined && { income }) }),
    add: (period, line) => c.post('/api/planner/money-plan/lines', { ...period, ...line }),
    update: (id, fields) => c.put(`/api/planner/money-plan/lines/${id}`, fields),
    remove: (id) => c.del(`/api/planner/money-plan/lines/${id}`),
    reset: (period) => c.post('/api/planner/money-plan/reset', period),
    raw: c,
  };
};

const ROWS = ['cashBalance', 'upiBalance', 'creditCardBalance', 'debitCardBalance', 'netBankingBalance', 'totalBalance'];
const snapshot = async (user) => {
  const where = { userId: user.id };
  const c = api(user).raw;
  const [balances, history, emis, payments, entries, assets, netWorth] = await Promise.all([
    c.get('/api/expenses/balances').then(r => Object.fromEntries(ROWS.map(k => [k, r.body.balances[k]]))),
    prisma.expense.findMany({ where, orderBy: { id: 'asc' } }),
    prisma.eMI.findMany({ where, orderBy: { id: 'asc' } }),
    prisma.eMIPayment.findMany({ where: { emi: where }, orderBy: { id: 'asc' } }),
    prisma.ledgerEntry.findMany({ where, orderBy: { id: 'asc' } }),
    prisma.asset.findMany({ where, orderBy: { id: 'asc' } }),
    c.get('/api/networth/summary').then(r => r.body),
  ]);
  return JSON.parse(JSON.stringify({ balances, history, emis, payments, entries, assets, netWorth }));
};

const names = (body, step) => body.lines[step].map(l => [l.name, l.amount]);

test('quick start splits take-home pay 50/20/30 and touches no money', async () => {
  const user = await createUser();
  const p = api(user);
  await p.raw.post('/api/expenses', { title: 'Opening', amount: 40000, type: 'income', category: 'Salary', accountType: 'UPI', paymentMethod: 'UPI', expenseDate: iso(now, 1) });
  const start = await snapshot(user);

  const res = await p.setUp(now, 'quickstart', 50000);
  assert.equal(res.status, 201);
  assert.deepEqual(names(res.body, 'INCOME'), [['Salary', 50000]]);
  assert.deepEqual(names(res.body, 'NEEDS'), [['Rent / housing', 12500], ['Food & groceries', 7500], ['Bills & utilities', 5000]]);
  assert.deepEqual(names(res.body, 'SAVE'), [['Emergency fund', 5000], ['SIP / mutual fund', 5000]]);
  assert.deepEqual(res.body.summary.totals, { income: 50000, needs: 25000, save: 10000, invest: 5000, wants: 14900, planned: 49900, leftOver: 100, overBy: 0 });
  assert.deepEqual(res.body.summary.shares, { needs: 50, save: 20, wants: 30, leftOver: 0 });

  // The emergency line links to an emergency fund goal whose first target is 6 months of must-pay.
  const emergencyLine = res.body.lines.SAVE.find(l => l.kind === 'EMERGENCY');
  const goal = res.body.goals.find(g => g.kind === 'EMERGENCY');
  assert.equal(emergencyLine.goalId, goal.id);
  assert.equal(goal.targetAmount, 150000);
  const health = Object.fromEntries(res.body.summary.health.map(h => [h.key, h.status]));
  assert.deepEqual(health, { savingsRate: 'good', needsShare: 'good', wantsShare: 'good', emergencyMonths: 'bad' });

  assert.deepEqual(await snapshot(user), start);
});

test('EMIs come first in must-pay; when they take more than half, lifestyle shrinks', async () => {
  const user = await createUser();
  const p = api(user);
  await p.raw.post('/api/emis', { title: 'Home loan', type: 'FIXED', totalAmount: 3600000, emiAmount: 30000, totalInstallments: 120, startDate: iso(prev, 1) });

  const res = await p.setUp(now, 'quickstart', 50000);
  assert.deepEqual(names(res.body, 'NEEDS'), [['EMI', 30000]]);
  assert.equal(res.body.lines.NEEDS[0].kind, 'EMI');
  const { totals } = res.body.summary;
  assert.equal(totals.overBy, 0);
  assert.ok(totals.wants <= 10000, 'lifestyle only gets what is left after must-pay and saving');
  const emi = res.body.summary.health.find(h => h.key === 'emiShare');
  assert.deepEqual([emi.value, emi.status], [60, 'bad']);
});

test('an older nine-figure plan converts to lines with the same amount left over', async () => {
  const user = await createUser();
  const p = api(user);
  const older = { salaryAmount: 30000, allowanceAmount: 2500, rentAmount: 2500, emiAmount: 4100, emergencySavingsAmount: 3000, generalSavingsAmount: 2000, shoppingAmount: 1500, travelAmount: 1000, foodAmount: 4000 };
  const legacy = await p.raw.put('/api/planner/salary-plan', { ...prev, ...older });
  const oldLeft = legacy.body.summary.moneyRemaining;

  const before = await p.get(now);
  assert.deepEqual(before.body.copyFrom, { ...prev, older: true });
  const res = await p.setUp(now, 'copy');
  assert.equal(res.status, 201);
  assert.deepEqual(names(res.body, 'INCOME'), [['Salary', 30000], ['Allowance', 2500]]);
  assert.deepEqual(names(res.body, 'NEEDS'), [['Covered by allowance', 2500], ['Rent', 2500], ['EMI', 4100], ['Food / other expenses', 4000]]);
  assert.deepEqual(names(res.body, 'SAVE'), [['Emergency savings', 3000], ['General savings', 2000]]);
  assert.deepEqual(names(res.body, 'WANTS'), [['Shopping / personal needs', 1500], ['Travel', 1000]]);
  assert.equal(res.body.summary.totals.leftOver, oldLeft);
  assert.equal(res.body.summary.totals.leftOver, 11900);
});

test('a new month copies the latest earlier money plan, goal links included', async () => {
  const user = await createUser();
  const p = api(user);
  await p.setUp(prev, 'blank');
  const goal = (await p.raw.post('/api/planner/goals', { name: 'New phone', targetAmount: 60000, targetDate: iso(shift(now, 6), 1) })).body;
  const goalId = goal.goal?.id || goal.id;
  await p.add(prev, { step: 'INCOME', name: 'Salary', amount: 40000 });
  await p.add(prev, { step: 'SAVE', name: 'Phone fund', amount: 5000, kind: 'GOAL', goalId });

  const res = await p.setUp(now, 'copy');
  assert.deepEqual(names(res.body, 'INCOME'), [['Salary', 40000]]);
  assert.deepEqual(res.body.lines.SAVE.map(l => [l.name, l.kind, l.goalId]), [['Phone fund', 'GOAL', goalId]]);
  assert.equal(res.body.goals.find(g => g.id === goalId).requiredMonthly > 0, true);
});

test('a month is set up once, even when two starts race', async () => {
  const user = await createUser();
  const p = api(user);
  const results = await Promise.all([p.setUp(now, 'quickstart', 50000), p.setUp(now, 'quickstart', 50000)]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  const plan = await prisma.budgetPlan.findFirst({ where: { userId: user.id }, include: { lines: true } });
  assert.equal(plan.lines.filter(l => l.step === 'INCOME').length, 1);
  assert.equal((await p.setUp(now, 'copy')).status, 409);
  assert.equal((await p.setUp(next, 'copy')).status, 201);
});

test('lines can be added, edited and removed; over-planning shows how much', async () => {
  const user = await createUser();
  const p = api(user);
  assert.equal((await p.add(now, { step: 'NEEDS', name: 'Rent', amount: 100 })).body.code, 'PLAN_NOT_SET_UP');
  await p.setUp(now, 'blank');
  await p.add(now, { step: 'INCOME', name: 'Salary', amount: 20000 });
  const rent = (await p.add(now, { step: 'NEEDS', name: 'Rent', amount: 15000 })).body.lines.NEEDS[0];
  // An invest type on a must-pay line doesn't belong there and is dropped.
  const res = await p.add(now, { step: 'WANTS', name: 'Gadgets', amount: 8000, kind: 'INVESTMENT', investType: 'GOLD' });
  const gadgets = res.body.lines.WANTS[0];
  assert.deepEqual([gadgets.kind, gadgets.investType], [null, null]);
  assert.deepEqual([res.body.summary.totals.leftOver, res.body.summary.totals.overBy], [0, 3000]);

  const edited = await p.update(rent.id, { amount: 10000, name: 'House rent' });
  assert.deepEqual(names(edited.body, 'NEEDS'), [['House rent', 10000]]);
  assert.equal(edited.body.summary.totals.leftOver, 2000);
  const removed = await p.remove(gadgets.id);
  assert.equal(removed.body.lines.WANTS.length, 0);

  const sip = (await p.add(now, { step: 'SAVE', name: 'Index fund', amount: 2000, kind: 'INVESTMENT', investType: 'INDEX_FUND' })).body.lines.SAVE[0];
  assert.deepEqual([sip.kind, sip.investType], ['INVESTMENT', 'INDEX_FUND']);
  const reset = await p.reset(now);
  assert.equal(reset.body.setUp, false);
  assert.equal(await prisma.planLine.count(), 0);
});

test('another user\'s lines and goals are out of reach', async () => {
  const owner = await createUser();
  const other = await createUser();
  const o = api(owner);
  await o.setUp(now, 'quickstart', 30000);
  const line = (await o.get(now)).body.lines.NEEDS[0];
  const goal = (await o.get(now)).body.goals[0];

  const x = api(other);
  await x.setUp(now, 'blank');
  assert.equal((await x.update(line.id, { amount: 1 })).status, 404);
  assert.equal((await x.remove(line.id)).status, 404);
  assert.equal((await x.add(now, { step: 'SAVE', name: 'Steal', amount: 1, kind: 'GOAL', goalId: goal.id })).status, 404);
  assert.equal((await x.get(now)).body.goals.length, 0);
});

test('amounts and choices are validated', async () => {
  const user = await createUser();
  const p = api(user);
  assert.equal((await p.setUp(now, 'quickstart')).status, 400);
  assert.equal((await p.setUp(now, 'quickstart', 0)).status, 400);
  assert.equal((await p.setUp(now, 'whatever')).status, 400);
  assert.equal((await p.setUp(now, 'copy')).body.code, 'NOTHING_TO_COPY');
  await p.setUp(now, 'blank');
  for (const amount of [-1, 10.123, 'abc', null]) {
    assert.equal((await p.add(now, { step: 'NEEDS', name: 'Rent', amount })).status, 400, String(amount));
  }
  assert.equal((await p.add(now, { step: 'OTHER', name: 'Rent', amount: 1 })).status, 400);
  assert.equal((await p.add(now, { step: 'NEEDS', name: '   ', amount: 1 })).status, 400);
  assert.equal((await p.add(now, { step: 'NEEDS', name: 'x'.repeat(51), amount: 1 })).status, 400);
});
