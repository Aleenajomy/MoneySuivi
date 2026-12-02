// In-memory stand-in for /api/planner/money-plan* and /api/planner/goals* so the screen can be
// exercised end to end; the maths mirrors the backend in paise. Every write to transactions, EMIs,
// Lend/Borrow or Net Worth made while the planner is open is recorded so tests can assert there are none.
const paise = (v) => Math.round(Number(v) * 100);
const rupees = (p) => p / 100;
const percent = (part, whole) => (whole > 0 ? Math.round((part * 100) / whole) : null);
const STEPS = ['INCOME', 'NEEDS', 'SAVE', 'WANTS'];
const share = (p, pct) => Math.floor((p * pct) / 100);
const down100 = (p) => Math.floor(p / 10000) * 10000;

const band = (value, good, warn, higher) => {
  if (value === null) return 'missing';
  if (higher) return value >= good ? 'good' : value >= warn ? 'warn' : 'bad';
  return value <= good ? 'good' : value <= warn ? 'warn' : 'bad';
};

const summarize = (lines, goals) => {
  const sum = (f) => lines.filter(f).reduce((t, l) => t + paise(l.amount), 0);
  const income = sum(l => l.step === 'INCOME');
  const needs = sum(l => l.step === 'NEEDS');
  const save = sum(l => l.step === 'SAVE');
  const wants = sum(l => l.step === 'WANTS');
  const emi = sum(l => l.step === 'NEEDS' && l.kind === 'EMI');
  const left = income - needs - save - wants;
  const emergency = goals.find(g => g.kind === 'EMERGENCY');
  const months = emergency && needs > 0 ? Math.floor((paise(emergency.savedAmount) * 10) / needs) / 10 : null;
  const pct = (p) => percent(p, income);
  return {
    totals: {
      income: rupees(income), needs: rupees(needs), save: rupees(save), wants: rupees(wants),
      invest: rupees(sum(l => l.kind === 'INVESTMENT')), planned: rupees(needs + save + wants),
      leftOver: rupees(Math.max(left, 0)), overBy: rupees(Math.max(-left, 0)),
    },
    shares: { needs: pct(needs), save: pct(save), wants: pct(wants), leftOver: income > 0 && left > 0 ? pct(left) : 0 },
    guide: { needs: 50, wants: 30, save: 20 },
    health: [
      { key: 'savingsRate', value: pct(save), target: 20, status: band(pct(save), 20, 10, true) },
      { key: 'needsShare', value: pct(needs), target: 50, status: band(pct(needs), 50, 60, false) },
      { key: 'wantsShare', value: pct(wants), target: 30, status: band(pct(wants), 30, 40, false) },
      ...(emi > 0 ? [{ key: 'emiShare', value: pct(emi), target: 30, status: band(pct(emi), 30, 40, false) }] : []),
      { key: 'emergencyMonths', value: months, target: 6, status: !emergency || months === null ? 'missing' : band(months, 6, 3, true), suggestedTarget: rupees(needs * 6) },
    ],
  };
};

export async function setupPlannerMock(page, options = {}) {
  const state = {
    plans: {}, // key -> { lines: [] }
    goals: [],
    olderPlans: options.olderPlans || {},
    emiTrackerTotal: options.emiTrackerTotal ?? 4100,
    requests: [],
    otherPlannerCalls: [],
    moneyWrites: [],
    failLoad: Boolean(options.failLoad),
    loadDelayMs: options.loadDelayMs || 0,
    seq: 0,
  };
  const key = ({ year, month }) => `${year}-${month}`;
  const id = (prefix) => `${prefix}-${++state.seq}-0000-0000-000000000000`.slice(0, 36);
  const goalView = (g) => {
    const saved = g.contributions.reduce((t, c) => t + (c.type === 'WITHDRAWAL' ? -paise(c.amount) : paise(c.amount)), 0);
    const target = paise(g.targetAmount);
    return {
      ...g, savedAmount: rupees(saved), progress: Math.round((Math.max(saved, 0) * 100) / target), reached: saved >= target,
      overdue: false, requiredMonthly: g.targetDate && saved < target ? rupees(Math.ceil((target - saved) / 6)) : null,
    };
  };
  const earlier = (period) => Object.entries(state.plans)
    .map(([k, plan]) => { const [year, month] = k.split('-').map(Number); return { year, month, plan }; })
    .filter(({ year, month }) => year * 12 + month < period.year * 12 + period.month)
    .sort((a, b) => (b.year * 12 + b.month) - (a.year * 12 + a.month))[0];
  const body = (period) => {
    const plan = state.plans[key(period)];
    const goals = state.goals.map(goalView);
    const lines = plan?.lines || [];
    const source = earlier(period) || (state.olderPlans[key(period)] && { ...period, older: true });
    return {
      success: true, ...period, setUp: Boolean(plan),
      lines: Object.fromEntries(STEPS.map(s => [s, lines.filter(l => l.step === s)])),
      summary: plan ? summarize(lines, goals) : null,
      goals, emiTrackerTotal: state.emiTrackerTotal,
      copyFrom: source ? { year: source.year, month: source.month, older: Boolean(source.older) } : null,
    };
  };
  const json = (route, status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  const validAmount = (v) => /^\d+(\.\d{1,2})?$/.test(String(v));
  const emergencyGoal = (needs) => {
    let g = state.goals.find(x => x.kind === 'EMERGENCY');
    if (!g) {
      g = { id: id('goal'), kind: 'EMERGENCY', name: 'Emergency fund', targetAmount: needs > 0 ? rupees(needs * 6) : 100000, targetDate: null, contributions: [] };
      state.goals.push(g);
    }
    return g;
  };
  const line = (step, fields) => ({ id: id('line'), step, kind: null, investType: null, goalId: null, ...fields, amount: Number(fields.amount) });

  page.on('request', (req) => {
    const url = new URL(req.url());
    if (req.method() !== 'GET' && /\/api\/(expenses|emis|ledger|networth)/.test(url.pathname)) state.moneyWrites.push(`${req.method()} ${url.pathname}`);
  });

  await page.route('**/api/planner/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api\/planner/, '');
    const method = req.method();
    const data = req.postDataJSON?.() || {};
    const period = { year: Number(url.searchParams.get('year') || data.year), month: Number(url.searchParams.get('month') || data.month) };
    state.requests.push({ method, path, body: data });

    if (path === '/money-plan' && method === 'GET') {
      if (state.loadDelayMs) await new Promise(r => setTimeout(r, state.loadDelayMs));
      if (state.failLoad) return json(route, 500, { success: false, message: 'Something went wrong. Please try again.' });
      return json(route, 200, body(period));
    }
    if (path === '/money-plan/setup' && method === 'POST') {
      if (state.plans[key(period)]) return json(route, 409, { success: false, code: 'PLAN_ALREADY_SET_UP', message: 'This month already has a plan.' });
      let lines = [];
      if (data.mode === 'quickstart') {
        const income = paise(data.income);
        const emi = paise(state.emiTrackerTotal);
        const needsLeft = Math.max(share(income, 50) - emi, 0);
        const save = share(income, 20);
        const wants = Math.min(Math.max(income - emi - needsLeft - save, 0), share(income, 30));
        lines = [
          line('INCOME', { name: 'Salary', amount: rupees(income) }),
          ...(emi > 0 ? [line('NEEDS', { name: 'EMI', kind: 'EMI', amount: rupees(emi) })] : []),
          line('NEEDS', { name: 'Rent / housing', amount: rupees(down100(share(needsLeft, 50))) }),
          line('NEEDS', { name: 'Food & groceries', amount: rupees(down100(share(needsLeft, 30))) }),
          line('NEEDS', { name: 'Bills & utilities', amount: rupees(down100(share(needsLeft, 20))) }),
          line('SAVE', { name: 'Emergency fund', kind: 'EMERGENCY', amount: rupees(down100(share(save, 50))) }),
          line('SAVE', { name: 'SIP / mutual fund', kind: 'INVESTMENT', investType: 'MUTUAL_FUND', amount: rupees(down100(share(save, 50))) }),
          line('WANTS', { name: 'Shopping', amount: rupees(down100(share(wants, 40))) }),
          line('WANTS', { name: 'Eating out & fun', amount: rupees(down100(share(wants, 35))) }),
          line('WANTS', { name: 'Travel', amount: rupees(down100(share(wants, 25))) }),
        ];
        const needs = lines.filter(l => l.step === 'NEEDS').reduce((t, l) => t + paise(l.amount), 0);
        lines = lines.map(l => (l.kind === 'EMERGENCY' ? { ...l, goalId: emergencyGoal(needs).id } : l));
      } else if (data.mode === 'copy') {
        const source = earlier(period);
        const older = state.olderPlans[key(period)];
        if (source) lines = source.plan.lines.map(l => ({ ...l, id: id('line') }));
        else if (older) lines = older.map(l => line(l.step, l));
        else return json(route, 409, { success: false, code: 'NOTHING_TO_COPY', message: 'There is no earlier plan to copy.' });
      }
      state.plans[key(period)] = { lines };
      return json(route, 201, body(period));
    }
    if (path === '/money-plan/lines' && method === 'POST') {
      const plan = state.plans[key(period)];
      if (!plan) return json(route, 409, { success: false, code: 'PLAN_NOT_SET_UP', message: 'Start this month\'s plan first.' });
      if (!validAmount(data.amount)) return json(route, 400, { success: false, message: 'amount is invalid' });
      const { year, month, step, ...fields } = data;
      const created = line(step, fields);
      if (created.kind === 'EMERGENCY' && !created.goalId) created.goalId = emergencyGoal(0).id;
      plan.lines.push(created);
      return json(route, 201, body(period));
    }
    const lineMatch = /^\/money-plan\/lines\/(.+)$/.exec(path);
    if (lineMatch) {
      const [periodKey, plan] = Object.entries(state.plans).find(([, p]) => p.lines.some(l => l.id === lineMatch[1])) || [];
      if (!plan) return json(route, 404, { success: false, message: 'Plan line not found' });
      const [year, month] = periodKey.split('-').map(Number);
      if (method === 'DELETE') plan.lines = plan.lines.filter(l => l.id !== lineMatch[1]);
      if (method === 'PUT') {
        if (data.amount !== undefined && !validAmount(data.amount)) return json(route, 400, { success: false, message: 'amount is invalid' });
        plan.lines = plan.lines.map(l => (l.id === lineMatch[1] ? { ...l, ...data, ...(data.amount !== undefined && { amount: Number(data.amount) }) } : l));
      }
      return json(route, 200, body({ year, month }));
    }
    if (path === '/money-plan/reset' && method === 'POST') {
      delete state.plans[key(period)];
      return json(route, 200, body(period));
    }
    if (path === '/goals' && method === 'POST') {
      const goal = { id: id('goal'), kind: data.kind || 'GOAL', name: data.name, targetAmount: Number(data.targetAmount), targetDate: data.targetDate || null, contributions: [] };
      state.goals.push(goal);
      return json(route, 201, { success: true, goal: goalView(goal) });
    }
    const contribution = /^\/goals\/(.+)\/contributions$/.exec(path);
    if (contribution && method === 'POST') {
      const goal = state.goals.find(g => g.id === contribution[1]);
      goal.contributions.push({ type: data.type, amount: Number(data.amount) });
      return json(route, 201, { success: true });
    }
    const goalMatch = /^\/goals\/([^/]+)$/.exec(path);
    if (goalMatch && method === 'PUT') {
      const goal = state.goals.find(g => g.id === goalMatch[1]);
      Object.assign(goal, { ...data, ...(data.targetAmount !== undefined && { targetAmount: Number(data.targetAmount) }) });
      return json(route, 200, { success: true, goal: goalView(goal) });
    }
    if (goalMatch && method === 'DELETE') {
      state.goals = state.goals.filter(g => g.id !== goalMatch[1]);
      Object.values(state.plans).forEach(p => { p.lines = p.lines.map(l => (l.goalId === goalMatch[1] ? { ...l, goalId: null } : l)); });
      return json(route, 200, { success: true });
    }
    state.otherPlannerCalls.push(`${method} ${path}`);
    return json(route, 404, { success: false, message: 'Route not found' });
  });

  return state;
}
