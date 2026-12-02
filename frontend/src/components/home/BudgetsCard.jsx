import { Wallet } from 'lucide-react'
import HomeCard from './HomeCard'
import { formatCurrency } from '../../utils/constants'

const barColour = (pct) => (pct >= 100 ? 'bg-red-500' : pct >= 90 ? 'bg-orange-500' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-500')

export default function BudgetsCard({ budgets, onManage }) {
  const top = budgets.slice().sort((a, b) => (b.percentage || 0) - (a.percentage || 0)).slice(0, 3)
  return (
    <HomeCard title="Budgets" icon={Wallet} action={top.length ? 'Manage' : 'Set one'} onAction={onManage} testId="budgets">
      {!top.length ? (
        <p className="text-sm dark:text-gray-400 text-slate-500">Set a monthly limit for a category to see how much is left.</p>
      ) : (
        <ul className="space-y-4">
          {top.map(b => (
            <li key={b.id}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold dark:text-gray-200 text-slate-700">{b.category}</span>
                <span className={`font-bold ${b.percentage >= 100 ? 'text-red-500' : 'dark:text-gray-300 text-slate-600'}`}>{b.percentage}%</span>
              </div>
              <div className="h-2 mt-1.5 dark:bg-dark-border bg-slate-200 rounded-full overflow-hidden" aria-hidden="true">
                <div className={`h-full rounded-full ${barColour(b.percentage)}`} style={{ width: `${Math.min(b.percentage, 100)}%` }} />
              </div>
              <p className={`text-xs mt-1 tabular-nums ${Number(b.spent) > Number(b.monthlyLimit) ? 'text-red-500 font-semibold' : 'dark:text-gray-400 text-slate-500'}`}>
                {Number(b.spent) > Number(b.monthlyLimit)
                  ? `${formatCurrency(Number(b.spent) - Number(b.monthlyLimit))} over the ${formatCurrency(b.monthlyLimit)} limit`
                  : `${formatCurrency(Number(b.monthlyLimit) - Number(b.spent))} left of ${formatCurrency(b.monthlyLimit)}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </HomeCard>
  )
}
