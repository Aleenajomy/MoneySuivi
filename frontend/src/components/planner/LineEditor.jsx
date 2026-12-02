import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import Modal from '../common/Modal'
import ConfirmDialog from '../ConfirmDialog'
import { amountError } from '../../utils/planner'
import { INVEST_TYPES, SAVE_KINDS, stepOf } from '../../utils/moneyPlan'

/**
 * Adds or edits one plan line. A Save line can be an emergency fund, a goal (an existing one, or a
 * new goal made here), an investment, or plain saving. Only planning figures are written.
 */
export default function LineEditor({ step, line, preset, goals, onSave, onDelete, onCreateGoal, onClose }) {
  const meta = stepOf(step)
  const start = line || preset || {}
  const [name, setName] = useState(start.name || '')
  const [amount, setAmount] = useState(line ? String(line.amount) : '')
  const [kind, setKind] = useState(start.kind || '')
  const [investType, setInvestType] = useState(start.investType || 'MUTUAL_FUND')
  const [goalId, setGoalId] = useState(start.goalId || (goals.find(g => g.kind === 'GOAL')?.id ?? 'new'))
  const [newGoal, setNewGoal] = useState({ target: '', date: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const goalChoices = goals.filter(g => g.kind === 'GOAL')
  const makingGoal = step === 'SAVE' && kind === 'GOAL' && goalId === 'new'

  const submit = async (e) => {
    e.preventDefault()
    const next = {
      name: name.trim() ? '' : 'Give this line a name',
      amount: amountError(amount, { label: 'Amount' }),
      target: makingGoal ? (amountError(newGoal.target, { label: 'Target' }) || (Number(newGoal.target) <= 0 ? 'Target must be more than ₹0' : '')) : '',
    }
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    setBusy(true)
    try {
      let linkedGoal = step === 'SAVE' && kind === 'GOAL' ? goalId : null
      if (makingGoal) {
        const goal = await onCreateGoal({ name: name.trim(), targetAmount: newGoal.target.trim(), ...(newGoal.date && { targetDate: newGoal.date }) })
        linkedGoal = goal.id
      }
      await onSave({
        name: name.trim(),
        amount: amount.trim(),
        kind: step === 'SAVE' || step === 'NEEDS' ? (kind || null) : null,
        investType: kind === 'INVESTMENT' ? investType : null,
        goalId: linkedGoal,
      })
      onClose()
    } catch {
      setBusy(false)
    }
  }

  return (
    <Modal onClose={onClose} title={line ? 'Edit line' : `Add to ${meta.title}`} subtitle={meta.help}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="line-name" className="label">Name</label>
          <input id="line-name" className="input" maxLength={50} value={name} onChange={e => setName(e.target.value)} autoFocus={!preset?.name} />
          {errors.name && <p role="alert" className="text-xs text-red-500 mt-1">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="line-amount" className="label">Amount per month</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 dark:text-gray-500 text-slate-400" aria-hidden="true">₹</span>
            <input id="line-amount" className="input !pl-7 tabular-nums" type="number" inputMode="decimal" min="0" step="0.01"
              value={amount} onChange={e => setAmount(e.target.value)} autoFocus={Boolean(preset?.name)} />
          </div>
          {errors.amount && <p role="alert" className="text-xs text-red-500 mt-1">{errors.amount}</p>}
        </div>

        {step === 'NEEDS' && (
          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
            <input type="checkbox" className="w-5 h-5 accent-sky-500" checked={kind === 'EMI'} onChange={e => setKind(e.target.checked ? 'EMI' : '')} />
            <span className="text-sm dark:text-gray-300 text-slate-600">This is a loan EMI</span>
          </label>
        )}

        {step === 'SAVE' && (
          <fieldset>
            <legend className="label">What is it for?</legend>
            <div className="grid grid-cols-2 gap-2">
              {SAVE_KINDS.map(k => (
                <label key={k.key} className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2 text-sm cursor-pointer transition-colors ${
                  kind === k.key ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-400 font-semibold' : 'dark:border-dark-border border-slate-200 dark:text-gray-300 text-slate-600'}`}>
                  <input type="radio" name="save-kind" className="sr-only" checked={kind === k.key} onChange={() => setKind(k.key)} />
                  {k.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {step === 'SAVE' && kind === 'INVESTMENT' && (
          <div>
            <label htmlFor="invest-type" className="label">Investment type</label>
            <select id="invest-type" className="input" value={investType} onChange={e => setInvestType(e.target.value)}>
              {INVEST_TYPES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
        )}

        {step === 'SAVE' && kind === 'GOAL' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="goal-pick" className="label">Goal</label>
              <select id="goal-pick" className="input" value={goalId} onChange={e => setGoalId(e.target.value)}>
                {goalChoices.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                <option value="new">+ New goal</option>
              </select>
            </div>
            {makingGoal && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-target" className="label">Target</label>
                  <input id="goal-target" className="input tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" placeholder="e.g. 60000"
                    value={newGoal.target} onChange={e => setNewGoal(g => ({ ...g, target: e.target.value }))} />
                  {errors.target && <p role="alert" className="text-xs text-red-500 mt-1">{errors.target}</p>}
                </div>
                <div>
                  <label htmlFor="goal-date" className="label">By (optional)</label>
                  <input id="goal-date" className="input" type="date" value={newGoal.date} onChange={e => setNewGoal(g => ({ ...g, date: e.target.value }))} />
                </div>
              </div>
            )}
          </div>
        )}

        <button type="submit" className="btn-primary w-full min-h-[48px]" disabled={busy}>{busy ? 'Saving…' : line ? 'Save' : 'Add line'}</button>
        {line && (
          <button type="button" onClick={() => setConfirmDelete(true)}
            className="w-full min-h-[44px] rounded-xl text-sm font-bold text-red-500 hover:bg-red-500/10 flex items-center justify-center gap-2">
            <Trash2 size={16} aria-hidden="true" /> Remove line
          </button>
        )}
      </form>
      <ConfirmDialog open={confirmDelete} variant="delete" title="Remove this line?"
        message={`"${line?.name}" is removed from this month's plan. No money moves.`} confirmText="Remove"
        onConfirm={async () => { setConfirmDelete(false); try { await onDelete(); onClose() } catch { /* toast shown */ } }}
        onCancel={() => setConfirmDelete(false)} />
    </Modal>
  )
}
