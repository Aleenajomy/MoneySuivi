import { useState } from 'react'
import { Copy, FilePlus2, Sparkles } from 'lucide-react'
import { amountError, formatAmount, periodLabel } from '../../utils/planner'

/** First visit to a month: a suggested plan from take-home pay, a copy of an earlier month, or blank. */
export default function QuickStart({ period, copyFrom, emiTrackerTotal, onStart }) {
  const [income, setIncome] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const start = async (mode, value) => {
    setBusy(mode)
    try {
      await onStart(mode, value)
    } catch {
      setBusy('')
    }
  }

  const submit = (e) => {
    e.preventDefault()
    const message = amountError(income, { label: 'Take-home pay' }) || (Number(income) <= 0 ? 'Take-home pay must be more than ₹0' : '')
    setError(message)
    if (!message) start('quickstart', income.trim())
  }

  return (
    <div className="space-y-4" data-testid="quick-start">
      <form onSubmit={submit} className="card p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-1">
          <Sparkles size={18} className="text-sky-500" aria-hidden="true" />
          <h2 className="text-base font-bold dark:text-white text-slate-800">Plan {periodLabel(period)} in one step</h2>
        </div>
        <p className="text-sm dark:text-gray-400 text-slate-500 mb-4">
          Enter what reaches your account each month. We’ll suggest a plan using the 50 / 30 / 20 guide:
          half for must-pay costs, a fifth saved and invested first, the rest for lifestyle. You can change every amount.
        </p>
        <label htmlFor="take-home" className="label">Monthly take-home pay</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 dark:text-gray-500 text-slate-400" aria-hidden="true">₹</span>
          <input id="take-home" className="input !pl-7 tabular-nums text-lg" type="number" inputMode="decimal" min="0" step="0.01"
            placeholder="e.g. 45000" value={income} onChange={e => setIncome(e.target.value)}
            aria-invalid={error ? true : undefined} aria-describedby={error ? 'take-home-error' : undefined} />
        </div>
        {error && <p id="take-home-error" role="alert" className="text-xs text-red-500 mt-1">{error}</p>}
        {Number(emiTrackerTotal) > 0 && (
          <p className="text-xs dark:text-gray-400 text-slate-500 mt-2">Your EMIs ({formatAmount(emiTrackerTotal)} a month) are added as must-pay first.</p>
        )}
        <button type="submit" className="btn-primary w-full min-h-[48px] mt-4" disabled={Boolean(busy)}>
          {busy === 'quickstart' ? 'Creating…' : 'Suggest my plan'}
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        {copyFrom && (
          <button type="button" onClick={() => start('copy')} disabled={Boolean(busy)}
            className="card p-4 min-h-[56px] flex items-center gap-3 text-left hover:border-sky-500/40 transition-colors">
            <Copy size={18} className="text-sky-500 flex-shrink-0" aria-hidden="true" />
            <span>
              <span className="block text-sm font-bold dark:text-white text-slate-800">Copy {periodLabel(copyFrom)}</span>
              <span className="block text-xs dark:text-gray-400 text-slate-500">
                {copyFrom.older ? 'Your earlier plan, set out in the new steps' : 'Same lines and amounts'}
              </span>
            </span>
          </button>
        )}
        <button type="button" onClick={() => start('blank')} disabled={Boolean(busy)}
          className="card p-4 min-h-[56px] flex items-center gap-3 text-left hover:border-sky-500/40 transition-colors">
          <FilePlus2 size={18} className="text-sky-500 flex-shrink-0" aria-hidden="true" />
          <span>
            <span className="block text-sm font-bold dark:text-white text-slate-800">Start blank</span>
            <span className="block text-xs dark:text-gray-400 text-slate-500">Add your own lines step by step</span>
          </span>
        </button>
      </div>
    </div>
  )
}
