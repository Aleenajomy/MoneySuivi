import { useState } from 'react'
import { CheckCircle, ChevronDown, ChevronUp, Pencil, Trash2, Wallet } from 'lucide-react'
import ConfirmDialog from '../ConfirmDialog'
import { formatCurrency, formatShortDate, getLoanDetails } from '../../utils/constants'
import { todayLocal } from '../../utils/dates'
import { getNextDue } from './loanDates'

export default function EMICard({ emi, onPay, onDelete, onEdit, onDeletePayment }) {
  const details = getLoanDetails(emi)
  const isFixed = emi.type !== 'FLEXIBLE'
  const paid = emi.paidInstallments
  const total = emi.totalInstallments

  const amountPaid = details.amountPaid
  const amountRemaining = details.remainingBalance
  const pct = details.hasInterest
    ? (isFixed
        // Fixed EMI: repaid % = principal paid ÷ original principal (from amortisation schedule)
        ? (emi.totalAmount > 0 ? Math.min(100, Math.round((details.principalPaid / emi.totalAmount) * 100)) : 0)
        // Flexible: repaid % = total paid ÷ total payable (includes accrued interest)
        : (details.totalPayableAmount > 0 ? Math.min(100, Math.round((amountPaid / details.totalPayableAmount) * 100)) : 0))
    : (emi.totalAmount > 0 ? Math.min(100, Math.round((amountPaid / emi.totalAmount) * 100)) : 0)

  const blockCount = Math.min(10, Math.max(0, Math.round(pct / 10)))
  const emptyCount = 10 - blockCount
  const progressBlocks = '█'.repeat(blockCount) + '░'.repeat(emptyCount)

  const nextDue = emi.nextDueDate ? new Date(emi.nextDueDate) : isFixed ? getNextDue(emi.startDate, paid) : null

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const isOverdue = emi.active && nextDue && nextDue < today

  const [showHistory, setShowHistory] = useState(false)
  const [payMode, setPayMode] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [payNote, setPayNote] = useState('')
  const [payDate, setPayDate] = useState(todayLocal)
  const [savingPayment, setSavingPayment] = useState(false)
  const [confirmPay, setConfirmPay] = useState(false)
  const [confirmDeleteLoan, setConfirmDeleteLoan] = useState(false)
  const [confirmDeletePayment, setConfirmDeletePayment] = useState(null)

  const handlePaySubmit = async (e) => {
    e.preventDefault()
    setSavingPayment(true)
    try {
      await onPay(emi.id, { amount: Number(payAmount), note: payNote, paidAt: payDate })
      setPayMode(false)
      setPayAmount('')
      setPayNote('')
    } catch { }
    finally { setSavingPayment(false) }
  }

  const handleQuickPayFixed = () => setConfirmPay(true)

  return (
    <div className={`card p-4 relative overflow-hidden transition-all duration-300 ${isOverdue ? 'border border-red-500/30 dark:bg-red-500/2 bg-red-500/1' : ''}`}>
      <div className="flex items-start justify-between mb-3.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold dark:text-white text-slate-800 text-sm tracking-tight">{emi.title}</h3>
            <span className={`text-xs font-extrabold uppercase px-1.5 py-0.5 rounded-md ${isFixed ? 'text-sky-500 bg-sky-500/10' : 'text-cyan-500 bg-cyan-500/10'}`}>
              {isFixed ? 'Fixed EMI' : 'Flexible'}
            </span>
            {emi.interestRate && (
              <span className="text-xs font-extrabold uppercase px-1.5 py-0.5 rounded-md text-emerald-500 bg-emerald-500/10 dark:text-emerald-400">
                {emi.interestRate}% p.a.
              </span>
            )}
          </div>
          <p className="text-xs dark:text-gray-400 text-gray-500 mt-1 flex items-center gap-1.5 flex-wrap">
            {isFixed ? (
              <span>{paid}/{total} paid</span>
            ) : (
              <span>Flexible payments</span>
            )}
            {emi.active && nextDue && (
              <>
                <span className="opacity-40">•</span>
                {isOverdue ? (
                  <span className="text-red-400 font-extrabold flex items-center gap-0.5">Overdue: {formatShortDate(nextDue)}</span>
                ) : (
                  <span>Next: {formatShortDate(nextDue)}</span>
                )}
              </>
            )}
          </p>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1">
          <button onClick={() => onEdit(emi)}
            className="w-11 h-11 rounded-xl hover:bg-sky-500/10 text-gray-400 hover:text-sky-500 flex items-center justify-center transition-colors">
            <Pencil size={14} />
          </button>
          <button onClick={() => setConfirmDeleteLoan(true)}
            className="w-11 h-11 rounded-xl hover:bg-red-500/10 text-gray-400 hover:text-red-500 flex items-center justify-center transition-colors">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Big outstanding remaining balance view */}
      <div className="mb-4">
        <p className="text-xs dark:text-gray-500 text-gray-400 uppercase font-bold tracking-wider">Remaining Balance</p>
        <div className="flex items-baseline gap-2 mt-0.5">
          <span className="text-2xl font-black dark:text-white text-slate-800 tracking-tight">{formatCurrency(amountRemaining)}</span>
          {isFixed && emi.active && (
            <span className="text-xs dark:text-gray-400 text-gray-500">({formatCurrency(emi.emiAmount)}/mo)</span>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="flex items-center justify-between mb-3.5 text-xs font-semibold tracking-wider font-mono bg-slate-50 dark:bg-dark-bg/40 p-2.5 rounded-xl border dark:border-dark-border border-light-border">
        <span className="text-sky-500 dark:text-sky-400">{progressBlocks}</span>
        <span className="dark:text-gray-400 text-gray-500">{pct}%</span>
      </div>

      {/* Mini grid of numbers */}
      <div className="grid grid-cols-3 gap-2.5 text-xs border-b dark:border-dark-border border-light-border pb-3.5 mb-3.5">
        <div>
          <span className="dark:text-gray-500 text-gray-400 block font-medium">{details.hasInterest ? 'Principal' : 'Borrowed'}</span>
          <span className="font-extrabold dark:text-gray-300 text-slate-700">{formatCurrency(emi.totalAmount)}</span>
        </div>
        <div>
          <span className="dark:text-gray-500 text-gray-400 block font-medium">Paid Back</span>
          <span className="font-extrabold text-secondary">{formatCurrency(amountPaid)}</span>
        </div>
        <div>
          <span className="dark:text-gray-500 text-gray-400 block font-medium">Repaid %</span>
          <span className="font-extrabold dark:text-gray-300 text-slate-700">{pct}%</span>
        </div>
      </div>

      {/* Interest Tracking Breakdown (Only shown if interest rate is present) */}
      {details.hasInterest && (
        <div className="mb-3.5 p-3.5 rounded-2xl dark:bg-dark-bg bg-slate-50 border dark:border-dark-border border-slate-100 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="dark:text-gray-500 text-gray-400">Total Payable:</span>
            <span className="font-bold dark:text-gray-300 text-slate-700">{formatCurrency(details.totalPayableAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="dark:text-gray-500 text-gray-400">Accrued Interest:</span>
            <span className="font-bold text-amber-500 dark:text-amber-400">+{formatCurrency(details.accruedInterest)}</span>
          </div>
          <div className="flex justify-between pt-1 border-t dark:border-dark-border border-slate-100">
            <span className="dark:text-gray-500 text-gray-400">Principal Paid:</span>
            <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(details.principalPaid)}</span>
          </div>
          <div className="flex justify-between">
            <span className="dark:text-gray-500 text-gray-400">Interest Paid:</span>
            <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(details.interestPaid)}</span>
          </div>
        </div>
      )}

      {/* Repayments quick action panel */}
      {emi.active && (
        <div className="mb-3">
          {isFixed ? (
            <button
              onClick={handleQuickPayFixed}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-sky-500/10 text-sky-500 font-bold hover:bg-sky-500/20 active:scale-[0.98] transition-all text-xs min-h-[44px]">
              <CheckCircle size={14} /> Pay Installment ({formatCurrency(emi.emiAmount)})
            </button>
          ) : (
            !payMode && (
              <button
                onClick={() => setPayMode(true)}
                className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-cyan-500/10 text-cyan-500 font-bold hover:bg-cyan-500/20 active:scale-[0.98] transition-all text-xs min-h-[44px]">
                <Wallet size={14} /> Record Repayment
              </button>
            )
          )}
        </div>
      )}

      {/* Inline Flexible Repayment drawer form */}
      {payMode && (
        <form onSubmit={handlePaySubmit} className="mb-4 p-3 rounded-2xl dark:bg-dark-bg bg-slate-50 border dark:border-dark-border border-slate-100 space-y-3 animate-fadeIn">
          <p className="text-xs font-bold dark:text-white text-slate-800">Record Repayment</p>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs dark:text-gray-500 text-gray-400 block mb-0.5">Amount (₹)</label>
              <input className="input py-1 text-xs" type="number" min="1" value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder={Math.round(amountRemaining)} required />
            </div>
            <div>
              <label className="text-xs dark:text-gray-500 text-gray-400 block mb-0.5">Date</label>
              <input className="input py-1 text-xs" type="date" value={payDate} onChange={e => setPayDate(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="text-xs dark:text-gray-500 text-gray-400 block mb-0.5">Note</label>
            <input className="input py-1 text-xs" type="text" value={payNote} onChange={e => setPayNote(e.target.value)} placeholder="e.g. Part payment, Chit funds" />
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={savingPayment} className="btn-primary min-h-[44px] py-2 text-xs flex-1">
              {savingPayment ? 'Saving...' : 'Save'}
            </button>
            <button type="button" onClick={() => { setPayMode(false); setPayAmount(''); setPayNote('') }} className="btn-secondary py-1.5 text-xs flex-1 min-h-[44px]">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Collapsible Payment History list */}
      {(() => {
        // Surface the hidden initial payment (stored in emi.paidAmount but not as a payment record)
        const logSum = (emi.payments || []).reduce((s, p) => s + Number(p.amount), 0)
        const initialHidden = Number(emi.paidAmount) - logSum
        const hasInitial = !isFixed && initialHidden > 0
        const totalLogCount = (emi.payments?.length || 0) + (hasInitial ? 1 : 0)

        if (totalLogCount === 0) return null
        return (
          <div className="mt-2.5">
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-1 text-xs dark:text-gray-400 text-gray-500 font-semibold hover:text-sky-500 transition-colors">
              {showHistory ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              {showHistory ? 'Hide Repayment Logs' : `Show Repayment Logs (${totalLogCount})`}
            </button>

            {showHistory && (
              <div className="mt-2.5 pt-2 border-t dark:border-dark-border border-light-border space-y-1.5 max-h-36 overflow-y-auto pr-1 animate-fadeIn scrollbar-none">
                {/* Hidden initial payment — show as read-only first entry */}
                {hasInitial && (
                  <div className="flex items-center justify-between text-xs dark:bg-dark-bg bg-slate-50 p-2 rounded-xl border dark:border-dark-border border-slate-100 opacity-70">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-secondary">{formatCurrency(initialHidden)}</span>
                        <span className="dark:text-gray-500 text-gray-400 text-xs">{formatShortDate(emi.startDate)}</span>
                      </div>
                      <p className="text-xs dark:text-gray-500 text-gray-400 mt-0.5">Initial payment (loan creation)</p>
                    </div>
                    {/* No delete button — this entry is part of the EMI record itself */}
                    <span className="text-xs text-gray-400 dark:text-gray-600 italic">auto</span>
                  </div>
                )}
                {/* Regular payment log entries */}
                {(emi.payments || []).map(payment => (
                  <div key={payment.id} className="flex items-center justify-between text-xs dark:bg-dark-bg bg-slate-50 p-2 rounded-xl border dark:border-dark-border border-slate-100">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-secondary">{formatCurrency(payment.amount)}</span>
                        <span className="dark:text-gray-500 text-gray-400 text-xs">{formatShortDate(payment.paidAt)}</span>
                      </div>
                      {payment.note && <p className="text-xs dark:text-gray-500 text-gray-400 mt-0.5">{payment.note}</p>}
                    </div>
                    <button type="button" onClick={() => setConfirmDeletePayment(payment.id)}
                      className="text-gray-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-500/10 transition-colors"
                      title="Delete payment log">
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })()}

      <ConfirmDialog
        open={confirmPay}
        variant="warning"
        title="Record Repayment?"
        message={`Mark payment of ${formatCurrency(emi.emiAmount)} for "${emi.title}"?`}
        confirmText="Yes, Record"
        onConfirm={async () => { setConfirmPay(false); try { await onPay(emi.id) } catch {} }}
        onCancel={() => setConfirmPay(false)}
      />
      <ConfirmDialog
        open={confirmDeleteLoan}
        variant="delete"
        title="Delete Loan?"
        message={`"${emi.title}" and all its repayment history will be permanently deleted.`}
        confirmText="Delete"
        onConfirm={() => { setConfirmDeleteLoan(false); onDelete(emi.id) }}
        onCancel={() => setConfirmDeleteLoan(false)}
      />
      <ConfirmDialog
        open={!!confirmDeletePayment}
        variant="delete"
        title="Delete Repayment?"
        message="This repayment record will be permanently removed."
        confirmText="Delete"
        onConfirm={() => { const id = confirmDeletePayment; setConfirmDeletePayment(null); onDeletePayment(id) }}
        onCancel={() => setConfirmDeletePayment(null)}
      />
    </div>
  )
}
