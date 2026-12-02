import { useState } from 'react'
import { Pencil, PiggyBank, Plus, ShieldCheck, Target } from 'lucide-react'
import Modal from '../common/Modal'
import ConfirmDialog from '../ConfirmDialog'
import { amountError, formatAmount } from '../../utils/planner'

const dateLabel = (iso) => new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' })

function GoalForm({ goal, onSave, onDelete, onClose }) {
  const [name, setName] = useState(goal?.name || '')
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : '')
  const [date, setDate] = useState(goal?.targetDate ? goal.targetDate.slice(0, 10) : '')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const next = {
      name: name.trim() ? '' : 'Give the goal a name',
      target: amountError(target, { label: 'Target' }) || (Number(target) <= 0 ? 'Target must be more than ₹0' : ''),
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setBusy(true)
    try {
      await onSave({ ...(goal && { id: goal.id }), name: name.trim(), targetAmount: target.trim(), targetDate: date || null })
      onClose()
    } catch {
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} title={goal ? 'Edit goal' : 'New goal'} subtitle="A phone, a trip, a down payment: anything you’re saving towards.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="goal-name" className="label">Name</label>
          <input id="goal-name" className="input" maxLength={50} value={name} onChange={e => setName(e.target.value)} autoFocus />
          {errors.name && <p role="alert" className="text-xs text-red-500 mt-1">{errors.name}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="goal-target-amount" className="label">Target</label>
            <input id="goal-target-amount" className="input tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" value={target} onChange={e => setTarget(e.target.value)} />
            {errors.target && <p role="alert" className="text-xs text-red-500 mt-1">{errors.target}</p>}
          </div>
          <div>
            <label htmlFor="goal-by" className="label">By (optional)</label>
            <input id="goal-by" className="input" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        <button type="submit" className="btn-primary w-full min-h-[48px]" disabled={busy}>{busy ? 'Saving…' : 'Save goal'}</button>
        {goal && goal.kind !== 'EMERGENCY' && (
          <button type="button" onClick={() => setConfirmDelete(true)} className="w-full min-h-[44px] rounded-xl text-sm font-bold text-red-500 hover:bg-red-500/10">
            Delete goal
          </button>
        )}
      </form>
      <ConfirmDialog open={confirmDelete} variant="delete" title="Delete this goal?"
        message="Its record of saved amounts is removed; linked plan lines stay. Your account balances don’t change." confirmText="Delete"
        onConfirm={async () => { setConfirmDelete(false); try { await onDelete(goal.id); onClose() } catch { /* toast shown */ } }}
        onCancel={() => setConfirmDelete(false)} />
    </Modal>
  )
}

function SavedForm({ goal, onSave, onClose }) {
  const [amount, setAmount] = useState('')
  const [type, setType] = useState('CONTRIBUTION')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const message = amountError(amount) || (Number(amount) <= 0 ? 'Amount must be more than ₹0' : '')
    setError(message)
    if (message) return
    setBusy(true)
    try {
      await onSave(goal.id, amount.trim(), type)
      onClose()
    } catch {
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} title={goal.name} subtitle={`Saved so far: ${formatAmount(goal.savedAmount)}`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Add or take out">
          {[['CONTRIBUTION', 'I saved'], ['WITHDRAWAL', 'I took out']].map(([key, label]) => (
            <button key={key} type="button" role="radio" aria-checked={type === key} onClick={() => setType(key)}
              className={`min-h-[44px] rounded-xl border text-sm font-semibold ${type === key ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'dark:border-dark-border border-slate-200 dark:text-gray-300 text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="saved-amount" className="label">Amount</label>
          <input id="saved-amount" className="input tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
          {error && <p role="alert" className="text-xs text-red-500 mt-1">{error}</p>}
        </div>
        <p className="text-xs dark:text-gray-400 text-slate-500">This only keeps count of what you’ve set aside. Your account balances don’t change.</p>
        <button type="submit" className="btn-primary w-full min-h-[48px]" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
    </Modal>
  )
}

/** Savings goals and the emergency fund, with what each needs per month to arrive on time. */
export default function GoalsCard({ goals, plannedFor, onSaveGoal, onDeleteGoal, onAddSaved }) {
  const [editing, setEditing] = useState(null) // goal, or {} for a new one
  const [adding, setAdding] = useState(null)

  return (
    <section className="card p-4 sm:p-5" aria-labelledby="goals-title" data-testid="goals">
      <header className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 id="goals-title" className="text-base font-bold dark:text-white text-slate-800">Goals</h2>
          <p className="text-xs dark:text-gray-400 text-slate-500">What your savings are for.</p>
        </div>
        <button type="button" onClick={() => setEditing({})} className="btn-secondary !w-auto flex-shrink-0 !py-2 min-h-[44px] text-sm flex items-center gap-1">
          <Plus size={15} aria-hidden="true" /> New goal
        </button>
      </header>

      {!goals.length && (
        <p className="text-sm dark:text-gray-400 text-slate-500 py-2">No goals yet. Add one, or add an emergency fund line in step 3.</p>
      )}

      <ul className="space-y-3">
        {goals.map(goal => {
          const Icon = goal.kind === 'EMERGENCY' ? ShieldCheck : Target
          const planned = plannedFor(goal.id)
          const needed = goal.requiredMonthly === null ? null : Number(goal.requiredMonthly)
          return (
            <li key={goal.id} className="rounded-2xl border dark:border-dark-border border-light-border p-3.5" data-testid="goal">
              <div className="flex items-start gap-3">
                <Icon size={18} className="text-emerald-500 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold dark:text-white text-slate-800 break-words">{goal.name}</p>
                  <p className="text-xs dark:text-gray-400 text-slate-500 tabular-nums">
                    {formatAmount(goal.savedAmount)} of {formatAmount(goal.targetAmount)}
                    {goal.targetDate && ` · by ${dateLabel(goal.targetDate)}`}
                  </p>
                </div>
                <button type="button" onClick={() => setEditing(goal)} aria-label={`Edit ${goal.name}`}
                  className="w-10 h-10 -mt-1 -mr-1 rounded-xl flex items-center justify-center dark:text-gray-400 text-slate-500 hover:text-sky-500 hover:bg-sky-500/10">
                  <Pencil size={15} />
                </button>
              </div>
              <div className="mt-2.5 h-2 rounded-full dark:bg-dark-border bg-slate-100 overflow-hidden" role="progressbar"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(goal.progress ?? 0, 100)} aria-label={`${goal.name} progress`}>
                <div className="h-full bg-emerald-500" style={{ width: `${Math.min(goal.progress ?? 0, 100)}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs dark:text-gray-400 text-slate-500">
                  {goal.reached
                    ? 'Reached. Well done!'
                    : goal.overdue
                      ? 'The date has passed. Pick a new date to see a monthly amount.'
                      : needed !== null
                        ? planned >= needed
                          ? `On track: planning ${formatAmount(planned)} of ${formatAmount(needed)} needed a month.`
                          : `Needs ${formatAmount(needed)} a month; this month plans ${formatAmount(planned)}.`
                        : `This month plans ${formatAmount(planned)}.`}
                </p>
                <button type="button" onClick={() => setAdding(goal)}
                  className="min-h-[40px] px-3 rounded-xl text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1">
                  <PiggyBank size={15} aria-hidden="true" /> Update saved
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      {editing && <GoalForm goal={editing.id ? editing : null} onSave={onSaveGoal} onDelete={onDeleteGoal} onClose={() => setEditing(null)} />}
      {adding && <SavedForm goal={adding} onSave={onAddSaved} onClose={() => setAdding(null)} />}
    </section>
  )
}
