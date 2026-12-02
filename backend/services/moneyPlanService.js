const prisma = require('../lib/prisma');
const calc = require('../utils/plannerCalculations');
const { HttpError } = require('../utils/http');
const { emiTrackerTotal } = require('./salaryPlanService');

const { toPaise, toApiAmount, paiseToDecimalString, sumPaise, percentOf } = calc;

// The money plan: Income -> Must-pay -> Save & invest -> Lifestyle -> left over. Every figure is a
// planning number on PlanLine rows; nothing here creates, changes or reads into a balance.

const STEPS = ['INCOME', 'NEEDS', 'SAVE', 'WANTS'];
const KINDS_BY_STEP = { INCOME: [], NEEDS: ['EMI'], SAVE: ['EMERGENCY', 'GOAL', 'INVESTMENT'], WANTS: [] };
const INVEST_TYPES = ['MUTUAL_FUND', 'INDEX_FUND', 'GOLD', 'FD_RD', 'PPF_NPS', 'STOCKS', 'OTHER'];
const MAX_LINES = 40;
// Guide shares of income (the 50/30/20 rule) and the limits the health check uses.
const GUIDE = { needs: 50, wants: 30, save: 20 };
const EMERGENCY_TARGET_MONTHS = 6;

const NOT_SET_UP = new HttpError(409, 'Start this month\'s plan first.', 'PLAN_NOT_SET_UP');
const ALREADY_SET_UP = new HttpError(409, 'This month already has a plan.', 'PLAN_ALREADY_SET_UP');
const TOO_MANY = new HttpError(422, `A month can have at most ${MAX_LINES} lines.`, 'TOO_MANY_LINES');
const LINE_NOT_FOUND = new HttpError(404, 'Plan line not found');
const GOAL_NOT_FOUND = new HttpError(404, 'Savings goal not found');
const NOTHING_TO_COPY = new HttpError(409, 'There is no earlier plan to copy.', 'NOTHING_TO_COPY');

const decimal = (paise) => paiseToDecimalString(paise);
const RUPEES_100 = 10000n;
const roundDown100 = (paise) => (paise / RUPEES_100) * RUPEES_100;
const share = (paise, percent) => (paise * BigInt(percent)) / 100n;

const findPlan = (userId, year, month, db = prisma) => db.budgetPlan.findUnique({
  where: { userId_year_month: { userId, year, month } },
  include: { lines: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
});

const isOlderPlanSetUp = (plan) => Boolean(plan) && plan.salaryAmount !== null;

/**
 * What a new month can start from: this month's older nine-field plan, else the latest earlier
 * month with a money plan, else the latest earlier older plan.
 */
const copySource = async (userId, year, month, db = prisma) => {
  const thisMonth = await db.budgetPlan.findUnique({ where: { userId_year_month: { userId, year, month } } });
  if (isOlderPlanSetUp(thisMonth)) return { plan: thisMonth, older: true };
  const earlier = { userId, OR: [{ year: { lt: year } }, { year, month: { lt: month } }] };
  const order = [{ year: 'desc' }, { month: 'desc' }];
  const withLines = await db.budgetPlan.findFirst({ where: { ...earlier, linesSetUpAt: { not: null } }, orderBy: order, include: { lines: true } });
  if (withLines) return { plan: withLines, older: false };
  const older = await db.budgetPlan.findFirst({ where: { ...earlier, salaryAmount: { not: null } }, orderBy: order });
  return older ? { plan: older, older: true } : null;
};

// The older plan as lines. The allowance paid for a cost directly, so it becomes income plus a
// matching must-pay line: the amount left over is exactly what the older plan showed.
const linesFromOlderPlan = (plan) => {
  const lines = [
    ['INCOME', null, 'Salary', plan.salaryAmount],
    ['INCOME', null, 'Allowance', plan.allowanceAmount],
    ['NEEDS', null, 'Covered by allowance', plan.allowanceAmount],
    ['NEEDS', null, 'Rent', plan.rentAmount],
    ['NEEDS', 'EMI', 'EMI', plan.emiAmount],
    ['NEEDS', null, 'Food / other expenses', plan.foodAmount],
    ['SAVE', 'EMERGENCY', 'Emergency savings', plan.emergencySavingsAmount],
    ['SAVE', null, 'General savings', plan.generalSavingsAmount],
    ['WANTS', null, 'Shopping / personal needs', plan.shoppingAmount],
    ['WANTS', null, 'Travel', plan.travelAmount],
  ];
  return lines
    .filter(([, , , amount]) => toPaise(amount) > 0n)
    .map(([step, kind, name, amount], i) => ({ step, kind, name, amount: decimal(toPaise(amount)), sortOrder: i }));
};

/**
 * A suggested plan from take-home income: 50% must-pay, 20% save & invest, 30% lifestyle, rounded
 * down to ₹100. Existing EMIs come first in must-pay; if they take more than half, lifestyle shrinks.
 */
const quickStartLines = (incomePaise, emiPaise) => {
  const needsBudget = share(incomePaise, GUIDE.needs);
  const saveBudget = share(incomePaise, GUIDE.save);
  const needsLeft = needsBudget > emiPaise ? needsBudget - emiPaise : 0n;
  const needsTotal = emiPaise + needsLeft;
  const wantsRoom = incomePaise - needsTotal - saveBudget;
  const wantsBudget = wantsRoom < share(incomePaise, GUIDE.wants) ? (wantsRoom > 0n ? wantsRoom : 0n) : share(incomePaise, GUIDE.wants);
  const lines = [
    ['INCOME', null, null, 'Salary', incomePaise],
    ['NEEDS', 'EMI', null, 'EMI', emiPaise],
    ['NEEDS', null, null, 'Rent / housing', share(needsLeft, 50)],
    ['NEEDS', null, null, 'Food & groceries', share(needsLeft, 30)],
    ['NEEDS', null, null, 'Bills & utilities', share(needsLeft, 20)],
    ['SAVE', 'EMERGENCY', null, 'Emergency fund', share(saveBudget, 50)],
    ['SAVE', 'INVESTMENT', 'MUTUAL_FUND', 'SIP / mutual fund', share(saveBudget, 50)],
    ['WANTS', null, null, 'Shopping', share(wantsBudget, 40)],
    ['WANTS', null, null, 'Eating out & fun', share(wantsBudget, 35)],
    ['WANTS', null, null, 'Travel', share(wantsBudget, 25)],
  ];
  return lines
    .map(([step, kind, investType, name, paise]) => [step, kind, investType, name, step === 'INCOME' || kind === 'EMI' ? paise : roundDown100(paise)])
    .filter(([step, kind, , , paise]) => step === 'INCOME' || paise > 0n || kind === 'EMERGENCY')
    .map(([step, kind, investType, name, paise], i) => ({ step, kind, investType, name, amount: decimal(paise), sortOrder: i }));
};

const DEFAULT_EMERGENCY_TARGET = 10000000n; // ₹1,00,000 when must-pay costs aren't known yet

// The emergency fund goal, made on first use so the emergency line and the health check can link
// to it. Its first target is six months of the plan's must-pay costs; the user can change it.
const emergencyGoal = async (tx, userId, needsPaise = 0n) => {
  const existing = await tx.savingsGoal.findFirst({ where: { userId, kind: 'EMERGENCY', archived: false }, orderBy: { createdAt: 'asc' } });
  if (existing) return existing;
  const target = needsPaise > 0n ? needsPaise * BigInt(EMERGENCY_TARGET_MONTHS) : DEFAULT_EMERGENCY_TARGET;
  return tx.savingsGoal.create({ data: { userId, kind: 'EMERGENCY', name: 'Emergency fund', targetAmount: decimal(target) } });
};

const needsOf = (lines) => sumPaise(lines.filter(l => l.step === 'NEEDS').map(l => l.amount));

/**
 * Starts the month's plan once: mode quickstart (needs income), copy (from copySource) or blank.
 * The row lock makes two concurrent starts resolve to one.
 */
const setUp = (userId, year, month, { mode, income }) => prisma.$transaction(async (tx) => {
  await tx.budgetPlan.createMany({ data: [{ userId, year, month }], skipDuplicates: true });
  const [row] = await tx.$queryRaw`SELECT id, "linesSetUpAt" FROM "BudgetPlan" WHERE "userId" = ${userId} AND year = ${year} AND month = ${month} FOR UPDATE`;
  if (row.linesSetUpAt) throw ALREADY_SET_UP;

  let lines = [];
  if (mode === 'quickstart') {
    lines = quickStartLines(toPaise(income), await emiTrackerTotal(userId, tx));
  } else if (mode === 'copy') {
    const source = await copySource(userId, year, month, tx);
    if (!source) throw NOTHING_TO_COPY;
    lines = source.older
      ? linesFromOlderPlan(source.plan)
      : source.plan.lines.map(({ step, kind, investType, name, amount, goalId, sortOrder }) => ({ step, kind, investType, name, amount, goalId, sortOrder }));
  }
  if (lines.some(l => l.kind === 'EMERGENCY' && !l.goalId)) {
    const goal = await emergencyGoal(tx, userId, needsOf(lines));
    lines = lines.map(l => (l.kind === 'EMERGENCY' && !l.goalId ? { ...l, goalId: goal.id } : l));
  }
  if (lines.length) await tx.planLine.createMany({ data: lines.map(l => ({ ...l, planId: row.id })) });
  await tx.budgetPlan.update({ where: { id: row.id }, data: { linesSetUpAt: new Date() } });
});

const requirePlan = async (tx, userId, year, month) => {
  const [row] = await tx.$queryRaw`SELECT id, "linesSetUpAt" FROM "BudgetPlan" WHERE "userId" = ${userId} AND year = ${year} AND month = ${month} FOR UPDATE`;
  if (!row || !row.linesSetUpAt) throw NOT_SET_UP;
  return row;
};

const checkGoal = async (db, userId, goalId) => {
  if (!goalId) return;
  const goal = await db.savingsGoal.findFirst({ where: { id: goalId, userId }, select: { id: true } });
  if (!goal) throw GOAL_NOT_FOUND;
};

// A kind or invest type that doesn't belong to the line's step is dropped rather than stored.
const lineFields = (step, input) => {
  const data = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.amount !== undefined) data.amount = decimal(toPaise(input.amount));
  if (input.kind !== undefined) data.kind = KINDS_BY_STEP[step].includes(input.kind) ? input.kind : null;
  const kind = data.kind !== undefined ? data.kind : input.currentKind;
  if (input.investType !== undefined || data.kind !== undefined) {
    data.investType = kind === 'INVESTMENT' && INVEST_TYPES.includes(input.investType) ? input.investType : null;
  }
  if (input.goalId !== undefined || data.kind !== undefined) {
    data.goalId = ['GOAL', 'EMERGENCY'].includes(kind) ? (input.goalId !== undefined ? input.goalId : input.currentGoalId ?? null) : null;
  }
  return data;
};

const addLine = (userId, { year, month, step, ...input }) => prisma.$transaction(async (tx) => {
  const plan = await requirePlan(tx, userId, year, month);
  const count = await tx.planLine.count({ where: { planId: plan.id } });
  if (count >= MAX_LINES) throw TOO_MANY;
  const data = lineFields(step, { kind: null, ...input });
  await checkGoal(tx, userId, data.goalId);
  if (data.kind === 'EMERGENCY' && !data.goalId) {
    data.goalId = (await emergencyGoal(tx, userId, needsOf(await tx.planLine.findMany({ where: { planId: plan.id } })))).id;
  }
  return tx.planLine.create({ data: { ...data, step, planId: plan.id, sortOrder: count } });
});

const findLine = async (db, userId, id) => {
  const line = await db.planLine.findFirst({ where: { id, plan: { userId } }, include: { plan: { select: { year: true, month: true } } } });
  if (!line) throw LINE_NOT_FOUND;
  return line;
};

const updateLine = async (userId, id, input) => {
  const line = await findLine(prisma, userId, id);
  const data = lineFields(line.step, { ...input, currentKind: line.kind, currentGoalId: line.goalId });
  await checkGoal(prisma, userId, data.goalId);
  if (data.kind === 'EMERGENCY' && !data.goalId) {
    const siblings = await prisma.planLine.findMany({ where: { planId: line.planId } });
    data.goalId = (await prisma.$transaction(tx => emergencyGoal(tx, userId, needsOf(siblings)))).id;
  }
  await prisma.planLine.update({ where: { id: line.id }, data });
  return line.plan;
};

const deleteLine = async (userId, id) => {
  const line = await findLine(prisma, userId, id);
  await prisma.planLine.delete({ where: { id: line.id } });
  return line.plan;
};

// Clears the month's money plan so it can be started again; older plan figures and goals are kept.
const reset = (userId, year, month) => prisma.$transaction(async (tx) => {
  const plan = await requirePlan(tx, userId, year, month);
  await tx.planLine.deleteMany({ where: { planId: plan.id } });
  await tx.budgetPlan.update({ where: { id: plan.id }, data: { linesSetUpAt: null } });
});

const STATUS = { good: 'good', warn: 'warn', bad: 'bad', missing: 'missing' };
const band = (value, goodAt, warnAt, higherIsBetter) => {
  if (value === null) return STATUS.missing;
  if (higherIsBetter) return value >= goodAt ? STATUS.good : value >= warnAt ? STATUS.warn : STATUS.bad;
  return value <= goodAt ? STATUS.good : value <= warnAt ? STATUS.warn : STATUS.bad;
};

/** Totals and the health check for a month's lines. Goals: [{ id, kind, savedAmount }]. */
const summarize = (lines, goals) => {
  const total = (step) => sumPaise(lines.filter(l => l.step === step).map(l => l.amount));
  const income = total('INCOME');
  const needs = total('NEEDS');
  const save = total('SAVE');
  const wants = total('WANTS');
  const planned = needs + save + wants;
  const leftOver = income - planned;
  const emi = sumPaise(lines.filter(l => l.step === 'NEEDS' && l.kind === 'EMI').map(l => l.amount));
  const invest = sumPaise(lines.filter(l => l.step === 'SAVE' && l.kind === 'INVESTMENT').map(l => l.amount));
  const pct = (part) => percentOf(part, income);

  const emergency = goals.find(g => g.kind === 'EMERGENCY' && !g.archived);
  // Months of must-pay costs the emergency fund would cover, to one decimal.
  const monthsCovered = emergency && needs > 0n ? Number((toPaise(emergency.savedAmount) * 10n) / needs) / 10 : null;

  const savingsRate = pct(save);
  const needsShare = pct(needs);
  const wantsShare = pct(wants);
  const emiShare = pct(emi);
  return {
    totals: {
      income: toApiAmount(income),
      needs: toApiAmount(needs),
      save: toApiAmount(save),
      invest: toApiAmount(invest),
      wants: toApiAmount(wants),
      planned: toApiAmount(planned),
      leftOver: toApiAmount(leftOver > 0n ? leftOver : 0n),
      overBy: toApiAmount(leftOver < 0n ? -leftOver : 0n),
    },
    shares: { needs: needsShare, save: savingsRate, wants: wantsShare, leftOver: income > 0n && leftOver > 0n ? pct(leftOver) : 0 },
    guide: GUIDE,
    health: [
      { key: 'savingsRate', value: savingsRate, target: GUIDE.save, status: band(savingsRate, GUIDE.save, 10, true) },
      { key: 'needsShare', value: needsShare, target: GUIDE.needs, status: band(needsShare, GUIDE.needs, 60, false) },
      { key: 'wantsShare', value: wantsShare, target: GUIDE.wants, status: band(wantsShare, GUIDE.wants, 40, false) },
      ...(emi > 0n ? [{ key: 'emiShare', value: emiShare, target: 30, status: band(emiShare, 30, 40, false) }] : []),
      {
        key: 'emergencyMonths',
        value: monthsCovered,
        target: EMERGENCY_TARGET_MONTHS,
        status: !emergency ? STATUS.missing : monthsCovered === null ? STATUS.missing : band(monthsCovered, EMERGENCY_TARGET_MONTHS, 3, true),
        suggestedTarget: toApiAmount(needs * BigInt(EMERGENCY_TARGET_MONTHS)),
      },
    ],
  };
};

const serializeLine = (l) => ({
  id: l.id,
  step: l.step,
  kind: l.kind,
  investType: l.investType,
  name: l.name,
  amount: toApiAmount(toPaise(l.amount)),
  goalId: l.goalId,
});

/** The month's plan for the screen. Goals come from loadGoals so they show saved amounts. */
const get = async (userId, year, month, loadGoals) => {
  const [plan, emiTotal, goals, source] = await Promise.all([
    findPlan(userId, year, month),
    emiTrackerTotal(userId),
    loadGoals(userId, { year, month }),
    copySource(userId, year, month),
  ]);
  const setUpDone = Boolean(plan?.linesSetUpAt);
  const lines = setUpDone ? plan.lines : [];
  return {
    year,
    month,
    setUp: setUpDone,
    lines: Object.fromEntries(STEPS.map(step => [step, lines.filter(l => l.step === step).map(serializeLine)])),
    summary: setUpDone ? summarize(lines, goals) : null,
    goals: goals.filter(g => !g.archived),
    emiTrackerTotal: toApiAmount(emiTotal),
    copyFrom: source ? { year: source.plan.year, month: source.plan.month, older: source.older } : null,
  };
};

module.exports = {
  STEPS, KINDS_BY_STEP, INVEST_TYPES, MAX_LINES, GUIDE,
  quickStartLines, linesFromOlderPlan, summarize,
  get, setUp, addLine, updateLine, deleteLine, reset,
};
