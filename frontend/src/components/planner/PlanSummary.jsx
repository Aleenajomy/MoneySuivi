import { AlertTriangle, CheckCircle2, CircleAlert, CircleDashed } from 'lucide-react'
import { formatAmount } from '../../utils/planner'
import { healthText } from '../../utils/moneyPlan'

const PARTS = [
  { key: 'needs', label: 'Must-pay', className: 'bg-amber-500', guide: 'needs' },
  { key: 'save', label: 'Save & invest', className: 'bg-emerald-500', guide: 'save' },
  { key: 'wants', label: 'Lifestyle', className: 'bg-violet-500', guide: 'wants' },
  { key: 'leftOver', label: 'Left over', className: 'bg-slate-300 dark:bg-slate-600' },
]

const HEALTH_ICON = {
  good: { icon: CheckCircle2, className: 'text-emerald-500' },
  warn: { icon: CircleAlert, className: 'text-amber-500' },
  bad: { icon: AlertTriangle, className: 'text-red-500' },
  missing: { icon: CircleDashed, className: 'dark:text-gray-400 text-slate-400' },
}

export default function PlanSummary({ summary }) {
  const { totals, shares, guide, health } = summary
  const over = Number(totals.overBy) > 0
  // Bar widths are shares of everything planned, so the bar stays whole even when over income.
  const barTotal = PARTS.reduce((t, p) => t + Number(totals[p.key]), 0)

  return (
    <section className="card p-5 sm:p-6 space-y-5" aria-labelledby="plan-summary-title" data-testid="plan-summary">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="plan-summary-title" className="text-sm font-semibold dark:text-gray-400 text-slate-500">
            {over ? 'Planned more than you earn' : 'Left over after your plan'}
          </h2>
          <p className={`text-3xl font-black tabular-nums ${over ? 'text-red-500' : 'dark:text-white text-slate-800'}`} data-testid="left-over">
            {over ? `−${formatAmount(totals.overBy)}` : formatAmount(totals.leftOver)}
          </p>
          <p className="text-xs dark:text-gray-400 text-slate-500 mt-1">
            {over
              ? 'Lower a lifestyle amount, or a must-pay one if you can, until this reaches ₹0.'
              : Number(totals.leftOver) > 0
                ? 'Not given a job yet. Moving it into savings is the easiest win.'
                : 'Every rupee has a job. Well planned.'}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs dark:text-gray-400 text-slate-500">Income</p>
          <p className="text-lg font-bold tabular-nums dark:text-white text-slate-800">{formatAmount(totals.income)}</p>
        </div>
      </div>

      <div>
        <div className="flex h-3 w-full overflow-hidden rounded-full dark:bg-dark-border bg-slate-100" aria-hidden="true">
          {barTotal > 0 && PARTS.map(p => {
            const width = (Number(totals[p.key]) / barTotal) * 100
            return width > 0 ? <div key={p.key} className={p.className} style={{ width: `${width}%` }} /> : null
          })}
        </div>
        <ul className="mt-3 space-y-1.5">
          {PARTS.map(p => (
            <li key={p.key} className="flex items-center gap-2 text-sm">
              <span className={`w-3 h-3 rounded-sm flex-shrink-0 ${p.className}`} aria-hidden="true" />
              <span className="flex-1 dark:text-gray-300 text-slate-600">{p.label}</span>
              <span className="tabular-nums font-semibold dark:text-white text-slate-800">{formatAmount(totals[p.key])}</span>
              <span className="tabular-nums w-24 text-right text-xs dark:text-gray-400 text-slate-500">
                {shares[p.key] === null ? '–' : `${shares[p.key]}%`}
                {p.guide && <span className="dark:text-gray-500 text-slate-400"> / {guide[p.guide]}%</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs dark:text-gray-500 text-slate-400 mt-2">Share of income / the 50 · 20 · 30 guide.</p>
      </div>

      <div className="border-t dark:border-dark-border border-light-border pt-4">
        <h3 className="text-sm font-bold dark:text-white text-slate-800 mb-2">Plan check</h3>
        <ul className="space-y-2" data-testid="health-check">
          {health.map(check => {
            const text = healthText(check)
            if (!text) return null
            const { icon: Icon, className } = HEALTH_ICON[check.status] || HEALTH_ICON.missing
            return (
              <li key={check.key} className="flex items-start gap-2 text-sm dark:text-gray-300 text-slate-600" data-status={check.status}>
                <Icon size={17} className={`${className} flex-shrink-0 mt-0.5`} aria-hidden="true" />
                <span>{text}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
