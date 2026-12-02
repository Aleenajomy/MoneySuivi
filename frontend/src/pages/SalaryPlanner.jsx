import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, ShieldCheck } from 'lucide-react'
import { usePlanner } from '../context/PlannerContext'
import PageHeader from '../components/common/PageHeader'
import ConfirmDialog from '../components/ConfirmDialog'
import { Skeleton } from '../components/Skeleton'
import MonthSelector from '../components/planner/MonthSelector'
import QuickStart from '../components/planner/QuickStart'
import PlanSummary from '../components/planner/PlanSummary'
import StepCard from '../components/planner/StepCard'
import LineEditor from '../components/planner/LineEditor'
import GoalsCard from '../components/planner/GoalsCard'
import { formatAmount, periodLabel } from '../utils/planner'
import { STEPS } from '../utils/moneyPlan'

function SaveStatus({ state }) {
  if (state === 'saving') return <span className="flex items-center gap-1 text-xs dark:text-gray-400 text-slate-500" role="status"><Loader2 size={13} className="animate-spin" /> Saving…</span>
  if (state === 'saved') return <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400" role="status"><CheckCircle2 size={13} /> Saved</span>
  return null
}

const SHARE_KEY = { NEEDS: 'needs', SAVE: 'save', WANTS: 'wants' }
const TOTAL_KEY = { INCOME: 'income', NEEDS: 'needs', SAVE: 'save', WANTS: 'wants' }

function Plan() {
  const { data, saveState, addLine, updateLine, removeLine, resetPlan, saveGoal, removeGoal, addSaved } = usePlanner()
  const [editor, setEditor] = useState(null) // { step, line?, preset? }
  const [confirmReset, setConfirmReset] = useState(false)
  const { lines, summary, goals, emiTrackerTotal } = data

  const emiLines = lines.NEEDS.filter(l => l.kind === 'EMI')
  const emiPlanned = emiLines.reduce((t, l) => t + Number(l.amount), 0)
  const emiDiffers = Number(emiTrackerTotal) > 0 && Number(emiTrackerTotal) !== emiPlanned
  const useTrackerEmi = () => (emiLines.length === 1
    ? updateLine(emiLines[0].id, { amount: String(emiTrackerTotal) })
    : addLine('NEEDS', { name: 'EMI', kind: 'EMI', amount: String(Math.max(Number(emiTrackerTotal) - emiPlanned, 0)) })
  ).catch(() => {})

  const linesFor = (goalId) => lines.SAVE.filter(l => l.goalId === goalId)
  const plannedFor = (goalId) => linesFor(goalId).reduce((t, l) => t + Number(l.amount), 0)
  // A goal's monthly amount is its plan line in step 3: update that line, or add one.
  const setMonthly = (goal, amount, line) => (line
    ? updateLine(line.id, { amount })
    : Number(amount) > 0
      ? addLine('SAVE', { name: goal.name, amount, kind: goal.kind === 'EMERGENCY' ? 'EMERGENCY' : 'GOAL', goalId: goal.id })
      : Promise.resolve())

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 min-h-[1.25rem]">
        <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <ShieldCheck size={14} aria-hidden="true" /> A plan only. It never changes your balances.
        </p>
        <SaveStatus state={saveState} />
      </div>

      <PlanSummary summary={summary} />

      {STEPS.map(step => (
        <StepCard key={step.key} step={step} lines={lines[step.key]}
          total={summary.totals[TOTAL_KEY[step.key]]}
          share={SHARE_KEY[step.key] ? summary.shares[SHARE_KEY[step.key]] : undefined}
          extra={step.key === 'NEEDS' && emiDiffers ? (
            <button type="button" onClick={useTrackerEmi} data-testid="use-emi-total"
              className="mt-2 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline underline-offset-2 text-left min-h-[32px]">
              Your Loans &amp; EMIs add up to {formatAmount(emiTrackerTotal)} a month. Use this
            </button>
          ) : null}
          onSaveAmount={(line, amount) => updateLine(line.id, { amount })}
          onEdit={(line) => setEditor({ step: step.key, line })}
          onAdd={(preset) => setEditor({ step: step.key, preset })} />
      ))}

      <GoalsCard goals={goals} plannedFor={plannedFor} linesFor={linesFor} onSaveGoal={saveGoal} onDeleteGoal={removeGoal}
        onAddSaved={addSaved} onSetMonthly={setMonthly} />

      <div className="flex justify-end">
        <button type="button" onClick={() => setConfirmReset(true)}
          className="min-h-[40px] px-3 rounded-xl text-sm font-semibold dark:text-gray-400 text-slate-500 hover:bg-slate-500/10 flex items-center gap-1.5">
          <RotateCcw size={14} aria-hidden="true" /> Start this month again
        </button>
      </div>

      {editor && (
        <LineEditor step={editor.step} line={editor.line} preset={editor.preset} goals={goals}
          onSave={(fields) => (editor.line ? updateLine(editor.line.id, fields) : addLine(editor.step, fields))}
          onDelete={() => removeLine(editor.line.id)}
          onCreateGoal={saveGoal}
          onClose={() => setEditor(null)} />
      )}

      <ConfirmDialog open={confirmReset} variant="warning" title="Start this month again?"
        message="This month's lines are cleared so you can start fresh. Goals and saved amounts stay. No money moves."
        confirmText="Clear plan"
        onConfirm={() => { setConfirmReset(false); resetPlan().catch(() => {}) }}
        onCancel={() => setConfirmReset(false)} />
    </div>
  )
}

export default function SalaryPlanner() {
  const { period, setPeriod, data, loaded, loading, error, refresh, setUp } = usePlanner()

  useEffect(() => { refresh(period) }, [period, refresh])

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Salary Planner" subtitle="Give every rupee a job: must-pay, save, then enjoy" />
      <MonthSelector period={period} onChange={setPeriod} />

      <div className={loading && loaded ? 'opacity-60 transition-opacity' : ''}>
        {error ? (
          <div className="card p-6 text-center" role="alert">
            <AlertTriangle size={22} className="text-amber-500 mx-auto mb-2" />
            <p className="font-bold text-sm dark:text-white text-slate-800">Could not load {periodLabel(period)}</p>
            <p className="text-xs dark:text-gray-400 text-slate-500 mt-1">{error}</p>
            <button type="button" onClick={() => refresh(period)} className="btn-primary text-sm mt-4 min-h-[44px]">Try again</button>
          </div>
        ) : !loaded ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading planner">
            {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-2xl" />)}
          </div>
        ) : data.setUp ? (
          <Plan />
        ) : (
          <QuickStart period={period} copyFrom={data.copyFrom} emiTrackerTotal={data.emiTrackerTotal} onStart={setUp} />
        )}
      </div>
    </div>
  )
}
