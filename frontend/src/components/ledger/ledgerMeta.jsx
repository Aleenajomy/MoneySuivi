import { TrendingUp, TrendingDown, ArrowDownLeft, ArrowUpRight, CheckCircle2 } from 'lucide-react'
import { formatCurrency } from '../../utils/constants'

export const TYPE_META = {
  LENT:               { label: 'You lent',        color: 'text-emerald-500', bg: 'bg-emerald-500/10', icon: ArrowUpRight,   sign: '+' },
  REPAYMENT_RECEIVED: { label: 'You got back',         color: 'text-sky-500',     bg: 'bg-sky-500/10',     icon: ArrowDownLeft, sign: '-' },
  BORROWED:           { label: 'You borrowed',     color: 'text-rose-500',    bg: 'bg-rose-500/10',    icon: ArrowDownLeft, sign: '-' },
  REPAYMENT_MADE:     { label: 'You paid back',    color: 'text-amber-500',   bg: 'bg-amber-500/10',   icon: ArrowUpRight,  sign: '+' },
}

export function BalanceChip({ balance }) {
  if (Math.abs(balance) < 1) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gray-100 dark:bg-dark-border text-xs font-bold text-gray-500 dark:text-gray-400">
        <CheckCircle2 size={12} aria-hidden="true" /> Settled
      </span>
    )
  }
  if (balance > 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-xs font-bold text-emerald-600 dark:text-emerald-400">
        <TrendingUp size={12} aria-hidden="true" /> Owes you {formatCurrency(balance)}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-xs font-bold text-rose-600 dark:text-rose-400">
      <TrendingDown size={12} aria-hidden="true" /> You owe {formatCurrency(Math.abs(balance))}
    </span>
  )
}
