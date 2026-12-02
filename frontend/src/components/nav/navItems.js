import {
  Home, Clock, Plus, PiggyBank, CreditCard, Repeat, WalletCards, HandCoins, BarChart3, Wallet, Bell, Settings,
} from 'lucide-react'

// One list drives the desktop sidebar, the phone tab bar and the phone "More" sheet, so a page
// is never reachable on one screen size and missing on the other.
export const NAV_GROUPS = [
  {
    title: null,
    items: [
      { path: '/', icon: Home, label: 'Home', tab: true },
      { path: '/history', icon: Clock, label: 'History', tab: true },
      { path: '/add', icon: Plus, label: 'Add Transaction', short: 'Add', tab: true, primary: true },
    ],
  },
  {
    title: 'Plan & save',
    items: [
      { path: '/planner', icon: PiggyBank, label: 'Salary Planner', short: 'Plan', tab: true, help: 'Give every rupee a job' },
      { path: '/budgets', icon: Wallet, label: 'Budgets', help: 'Spending limits by category' },
      { path: '/networth', icon: WalletCards, label: 'Net Worth', help: 'What you own minus what you owe' },
    ],
  },
  {
    title: 'Pay & track',
    items: [
      { path: '/emis', icon: CreditCard, label: 'Loans & EMIs', help: 'Loans and monthly instalments' },
      { path: '/recurring', icon: Repeat, label: 'Recurring', help: 'Payments that repeat' },
      { path: '/ledger', icon: HandCoins, label: 'Lend & Borrow', help: 'Money between you and others' },
      { path: '/analytics', icon: BarChart3, label: 'Analytics', help: 'Where your money goes' },
    ],
  },
  {
    title: 'Account',
    items: [
      { path: '/notifications', icon: Bell, label: 'Alerts', help: 'Budget and payment reminders' },
      { path: '/profile', icon: Settings, label: 'Profile', help: 'Settings, theme and help' },
    ],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap(g => g.items)
export const TAB_ITEMS = NAV_ITEMS.filter(i => i.tab)
export const MORE_ITEMS = NAV_ITEMS.filter(i => !i.tab)

export const isActivePath = (pathname, path) =>
  path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)

export const pageTitle = (pathname) => {
  if (pathname.startsWith('/edit/')) return 'Edit Transaction'
  return NAV_ITEMS.find(i => isActivePath(pathname, i.path))?.label || 'MoneySuivi'
}
