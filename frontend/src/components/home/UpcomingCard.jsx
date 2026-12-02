import { CalendarClock, Repeat } from 'lucide-react'
import HomeCard from './HomeCard'
import { formatCurrency, formatShortDate, getLoanDetails } from '../../utils/constants'

function Row({ title, detail, amount }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold dark:text-gray-200 text-slate-700 truncate">{title}</p>
        <p className="text-xs dark:text-gray-400 text-slate-500">{detail}</p>
      </div>
      <span className="text-sm font-bold tabular-nums text-danger flex-shrink-0">{amount}</span>
    </li>
  )
}

export default function UpcomingCard({ emis, recurring, onOpenLoans, onOpenRecurring }) {
  const loans = emis.filter(e => e?.active).slice(0, 3)
  const repeats = recurring.slice(0, 2)
  return (
    <HomeCard title="Coming up" icon={CalendarClock} action="Loans & EMIs" onAction={onOpenLoans} testId="upcoming">
      {!loans.length && !repeats.length ? (
        <p className="text-sm dark:text-gray-400 text-slate-500">No EMIs or repeating payments due.</p>
      ) : (
        <ul className="divide-y dark:divide-dark-border divide-light-border">
          {loans.map(emi => {
            const fixed = emi.type !== 'FLEXIBLE'
            const details = getLoanDetails(emi)
            return (
              <Row key={emi.id} title={emi.title}
                detail={fixed
                  ? `${emi.paidInstallments} of ${emi.totalInstallments} paid · due ${formatShortDate(emi.nextDueDate)}`
                  : `${formatCurrency(details.remainingBalance)} left to repay`}
                amount={emi.emiAmount ? formatCurrency(emi.emiAmount) : '—'} />
            )
          })}
          {repeats.map(item => (
            <Row key={item._id || item.id} title={item.title}
              detail={`Repeats ${String(item.recurringType || '').toLowerCase()} · next ${formatShortDate(item.nextRunDate)}`}
              amount={formatCurrency(item.amount)} />
          ))}
        </ul>
      )}
      <button type="button" onClick={onOpenRecurring}
        className="w-full min-h-[44px] mt-1 flex items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10">
        <Repeat size={15} aria-hidden="true" /> Manage recurring payments
      </button>
    </HomeCard>
  )
}
