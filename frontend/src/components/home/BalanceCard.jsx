import Modal from '../common/Modal'
import { formatCurrency } from '../../utils/constants'

export const ACCOUNT_ROWS = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'bank', label: 'Bank' },
  { key: 'creditCard', label: 'Credit card' },
  { key: 'debitCard', label: 'Debit card' },
]

export const balancesOf = (analytics = {}) => {
  const n = (v) => Number(v || 0)
  const rows = {
    cash: n(analytics?.cashBalance),
    upi: n(analytics?.upiBalance),
    bank: n(analytics?.netBankingBalance),
    creditCard: n(analytics?.creditCardBalance),
    debitCard: n(analytics?.debitCardBalance),
  }
  const total = analytics?.totalBalance ?? analytics?.balance ?? Object.values(rows).reduce((t, v) => t + v, 0)
  return { ...rows, total: Number(total) }
}

export default function BalanceCard({ balances, loading, onShowAll }) {
  const chips = ACCOUNT_ROWS.slice(0, 3)
  return (
    <section className="rounded-2xl p-5 sm:p-6 relative overflow-hidden bg-gradient-to-br from-sky-500 to-sky-700 dark:from-sky-900/70 dark:to-sky-950/60 border border-sky-500/20 text-white shadow-xl"
      aria-label="Total balance">
      <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/10 blur-xl pointer-events-none" aria-hidden="true" />
      <p className="text-sm font-semibold text-sky-100">Total balance</p>
      {loading ? (
        <div className="h-10 w-44 bg-white/20 rounded-xl animate-pulse my-2" />
      ) : (
        <p className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums my-1 break-words" data-testid="total-balance">
          {formatCurrency(balances.total)}
        </p>
      )}
      <ul className="flex flex-wrap gap-2 mt-3">
        {chips.map(row => (
          <li key={row.key} className="px-3 py-1.5 rounded-xl bg-white/15 text-sm flex items-center gap-1.5">
            <span className="text-sky-100">{row.label}</span>
            <span className="font-bold tabular-nums">{loading ? '…' : formatCurrency(balances[row.key])}</span>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onShowAll}
        className="mt-4 min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-bold active:scale-95 transition">
        See all accounts
      </button>
    </section>
  )
}

export function AccountsModal({ balances, onClose }) {
  return (
    <Modal title="Your accounts" subtitle="Balances worked out from your transactions." onClose={onClose} maxWidth="max-w-sm">
      <ul className="divide-y dark:divide-dark-border divide-light-border">
        {ACCOUNT_ROWS.map(row => (
          <li key={row.key} className="flex items-center justify-between py-3 text-sm">
            <span className="dark:text-gray-300 text-slate-600">{row.label}</span>
            <span className="font-bold tabular-nums dark:text-white text-slate-800">{formatCurrency(balances[row.key])}</span>
          </li>
        ))}
        <li className="flex items-center justify-between pt-3.5">
          <span className="font-bold dark:text-white text-slate-800">Total</span>
          <span className="text-lg font-black tabular-nums dark:text-white text-slate-800">{formatCurrency(balances.total)}</span>
        </li>
      </ul>
      <button type="button" onClick={onClose} className="btn-primary w-full mt-5 min-h-[44px]">Close</button>
    </Modal>
  )
}
