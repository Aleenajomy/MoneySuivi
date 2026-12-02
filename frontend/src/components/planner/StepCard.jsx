import { Pencil, Plus } from 'lucide-react'
import AmountRow from './AmountRow'
import { formatAmount } from '../../utils/planner'
import { lineBadge } from '../../utils/moneyPlan'

/** One plan step: its lines (amounts edit in place), the step total, and one-tap suggestions. */
export default function StepCard({ step, lines, total, share, extra, onSaveAmount, onEdit, onAdd }) {
  const used = new Set(lines.map(l => l.name.toLowerCase()))
  const suggestions = step.suggestions.filter(s => !used.has(s.name.toLowerCase())).slice(0, 4)

  return (
    <section className="card p-4 sm:p-5" aria-labelledby={`step-${step.key}`} data-testid={`step-${step.key}`}>
      <header className="flex items-start gap-3">
        <span className={`w-8 h-8 rounded-full ${step.bar} text-white text-sm font-black flex items-center justify-center flex-shrink-0`} aria-hidden="true">
          {step.number}
        </span>
        <div className="flex-1 min-w-0">
          <h2 id={`step-${step.key}`} className="text-base font-bold dark:text-white text-slate-800">{step.title}</h2>
          <p className="text-xs dark:text-gray-400 text-slate-500">{step.help}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-base font-black tabular-nums dark:text-white text-slate-800" data-testid={`total-${step.key}`}>{formatAmount(total)}</p>
          {share !== undefined && share !== null && <p className="text-xs dark:text-gray-400 text-slate-500">{share}% of income</p>}
        </div>
      </header>

      {extra}

      <div className="mt-2 divide-y dark:divide-dark-border divide-light-border">
        {lines.map(line => (
          <AmountRow key={line.id} label={line.name} hint={lineBadge(line)} value={line.amount}
            onSave={(amount) => onSaveAmount(line, amount)}
            action={(
              <button type="button" onClick={() => onEdit(line)} aria-label={`Edit ${line.name}`}
                className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center dark:text-gray-400 text-slate-500 hover:text-sky-500 hover:bg-sky-500/10 flex-shrink-0">
                <Pencil size={16} />
              </button>
            )} />
        ))}
        {!lines.length && <p className="py-3 text-sm dark:text-gray-400 text-slate-500">Nothing here yet.</p>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {suggestions.map(s => (
          <button key={s.name} type="button" onClick={() => onAdd(s)}
            className="min-h-[40px] px-3 rounded-xl border border-dashed dark:border-dark-border border-slate-300 text-sm dark:text-gray-300 text-slate-600 hover:border-sky-500 hover:text-sky-500 flex items-center gap-1">
            <Plus size={14} aria-hidden="true" /> {s.name}
          </button>
        ))}
        <button type="button" onClick={() => onAdd(null)}
          className="min-h-[40px] px-3 rounded-xl text-sm font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 flex items-center gap-1">
          <Plus size={14} aria-hidden="true" /> Other
        </button>
      </div>
    </section>
  )
}
