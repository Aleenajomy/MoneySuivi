import { formatAmount } from './planner'

// Plain-language copy for the four plan steps, the colour each uses, and one-tap suggestions.
export const STEPS = [
  {
    key: 'INCOME',
    number: 1,
    title: 'Money coming in',
    help: 'Your take-home salary and any other regular income.',
    bar: 'bg-sky-500',
    suggestions: [{ name: 'Salary' }, { name: 'Side income' }, { name: 'Rent received' }, { name: 'Allowance' }],
  },
  {
    key: 'NEEDS',
    number: 2,
    title: 'Must-pay',
    help: 'Bills you can’t skip: rent, EMIs, groceries, fees.',
    bar: 'bg-amber-500',
    suggestions: [
      { name: 'Rent / housing' }, { name: 'EMI', kind: 'EMI' }, { name: 'Food & groceries' }, { name: 'Bills & utilities' },
      { name: 'Insurance' }, { name: 'School fees' }, { name: 'Transport' }, { name: 'Phone & internet' },
    ],
  },
  {
    key: 'SAVE',
    number: 3,
    title: 'Save & invest first',
    help: 'Pay yourself before you spend. Aim for 20% of income.',
    bar: 'bg-emerald-500',
    suggestions: [
      { name: 'Emergency fund', kind: 'EMERGENCY' }, { name: 'SIP / mutual fund', kind: 'INVESTMENT', investType: 'MUTUAL_FUND' },
      { name: 'Index fund', kind: 'INVESTMENT', investType: 'INDEX_FUND' }, { name: 'PPF / NPS', kind: 'INVESTMENT', investType: 'PPF_NPS' },
      { name: 'Gold', kind: 'INVESTMENT', investType: 'GOLD' }, { name: 'FD / RD', kind: 'INVESTMENT', investType: 'FD_RD' },
      { name: 'Goal', kind: 'GOAL' },
    ],
  },
  {
    key: 'WANTS',
    number: 4,
    title: 'Lifestyle',
    help: 'Nice to have: shopping, eating out, trips, fun.',
    bar: 'bg-violet-500',
    suggestions: [{ name: 'Shopping' }, { name: 'Eating out & fun' }, { name: 'Travel' }, { name: 'Subscriptions' }, { name: 'Gifts' }],
  },
]

export const stepOf = (key) => STEPS.find(s => s.key === key)

export const SAVE_KINDS = [
  { key: 'EMERGENCY', label: 'Emergency fund' },
  { key: 'GOAL', label: 'Saving for a goal' },
  { key: 'INVESTMENT', label: 'Investment' },
  { key: '', label: 'Other saving' },
]

export const INVEST_TYPES = [
  { key: 'MUTUAL_FUND', label: 'Mutual fund (SIP)' },
  { key: 'INDEX_FUND', label: 'Index fund' },
  { key: 'PPF_NPS', label: 'PPF / NPS' },
  { key: 'FD_RD', label: 'FD / RD' },
  { key: 'GOLD', label: 'Gold' },
  { key: 'STOCKS', label: 'Stocks' },
  { key: 'OTHER', label: 'Other' },
]

export const lineBadge = (line) => {
  const badge = kindLabel(line)
  // Suggested lines are usually named after their kind; repeating it under the name is noise.
  return badge && badge.toLowerCase() !== line.name.trim().toLowerCase() ? badge : null
}

const kindLabel = (line) => {
  if (line.kind === 'EMI') return 'EMI'
  if (line.kind === 'EMERGENCY') return 'Emergency fund'
  if (line.kind === 'GOAL') return 'Goal'
  if (line.kind === 'INVESTMENT') return INVEST_TYPES.find(t => t.key === line.investType)?.label || 'Investment'
  return null
}

// One sentence per health check, written for someone who has never budgeted before.
export const healthText = (check) => {
  const v = check.value
  switch (check.key) {
    case 'savingsRate':
      if (v === null) return 'Add your income to see how much you save.'
      return check.status === 'good'
        ? `You save ${v}% of your income. Great — the guide is ${check.target}%.`
        : `You save ${v}% of your income. Try to reach ${check.target}%.`
    case 'needsShare':
      if (v === null) return null
      return check.status === 'good'
        ? `Must-pay costs take ${v}% of income — within the ${check.target}% guide.`
        : `Must-pay costs take ${v}% of income. Above ${check.target}% leaves little room to save.`
    case 'wantsShare':
      if (v === null) return null
      return check.status === 'good'
        ? `Lifestyle spending is ${v}% of income — within the ${check.target}% guide.`
        : `Lifestyle spending is ${v}% of income. The guide is up to ${check.target}%.`
    case 'emiShare':
      return check.status === 'bad'
        ? `EMIs take ${v}% of income. Above 40% is risky — avoid new loans and prepay when you can.`
        : `EMIs take ${v}% of income. Keep them under ${check.target}%.`
    case 'emergencyMonths':
      if (check.status === 'missing') return 'Start an emergency fund: aim for 6 months of must-pay costs.'
      return v >= check.target
        ? `Your emergency fund covers ${v} months of must-pay costs. You’re protected.`
        : `Your emergency fund covers ${v} of ${check.target} months (${formatAmount(check.suggestedTarget)}). Keep adding to it.`
    default:
      return null
  }
}
