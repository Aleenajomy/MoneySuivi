import { useState } from 'react'
import { Calendar, Info, Landmark } from 'lucide-react'
import Modal from '../common/Modal'
import { useEMI } from '../../context/EMIContext'
import { formatCurrency, formatShortDate, getLoanDetails } from '../../utils/constants'
import { todayLocal } from '../../utils/dates'
import { getNextDue } from './loanDates'

const empty = () => ({ title: '', totalAmount: '', emiAmount: '', totalInstallments: '', startDate: todayLocal(), paidInstallments: '0', note: '', type: 'FIXED', nextDueDate: '', paidAmount: '0', interestRate: '' })

const fromLoan = (emi) => ({
  title: emi.title,
  totalAmount: String(emi.totalAmount),
  emiAmount: String(emi.emiAmount || ''),
  totalInstallments: String(emi.totalInstallments || ''),
  paidInstallments: String(emi.paidInstallments || '0'),
  startDate: emi.startDate.slice(0, 10),
  note: emi.note || '',
  type: emi.type || 'FIXED',
  nextDueDate: emi.nextDueDate ? emi.nextDueDate.slice(0, 10) : '',
  paidAmount: String(emi.paidAmount || '0'),
  interestRate: emi.interestRate ? String(emi.interestRate) : '',
  updatedAt: emi.updatedAt,
})

/** Add or edit a loan, with a live preview of what is paid and left. */
export default function LoanForm({ emi, onClose }) {
  const { addEMI, updateEMI } = useEMI()
  const editId = emi?.id || null
  const [form, setForm] = useState(() => (emi ? fromLoan(emi) : empty()))
  const [trackInterest, setTrackInterest] = useState(Boolean(emi?.interestRate))
  const [saving, setSaving] = useState(false)

  const set = k => e => setForm(prev => ({ ...prev, [k]: e.target.value }))
  const setType = val => () => setForm(prev => ({ ...prev, type: val }))
  const closeModal = onClose

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = {
        title: form.title,
        totalAmount: Number(form.totalAmount),
        startDate: form.startDate,
        note: form.note,
        type: form.type,
        interestRate: trackInterest && form.interestRate ? Number(form.interestRate) : null,
      }
      if (form.type === 'FLEXIBLE') {
        payload.paidAmount = Number(form.paidAmount) || 0
        payload.nextDueDate = form.nextDueDate || null
      } else {
        payload.emiAmount = Number(form.emiAmount)
        payload.totalInstallments = Number(form.totalInstallments)
        payload.paidInstallments = Number(form.paidInstallments) || 0
      }
      if (editId) await updateEMI(editId, { ...payload, updatedAt: form.updatedAt })
      else await addEMI(payload)
      closeModal()
    } catch { }
    finally { setSaving(false) }
  }

  // Live preview calculations for the Add/Edit form
  const previewAmount = Number(form.totalAmount) || 0
  const previewEmi = Number(form.emiAmount) || 0
  const previewTenure = Number(form.totalInstallments) || 0

  const previewDetails = getLoanDetails({
    type: form.type,
    totalAmount: previewAmount,
    interestRate: trackInterest ? form.interestRate : null,
    emiAmount: previewEmi,
    totalInstallments: previewTenure,
    paidInstallments: Number(form.paidInstallments) || 0,
    paidAmount: Number(form.paidAmount) || 0,
    startDate: form.startDate,
    payments: [],
    active: true
  })

  const previewPaid = previewDetails.amountPaid
  const previewRemaining = previewDetails.remainingBalance
  const previewPct = previewDetails.hasInterest
    ? (previewDetails.totalPayableAmount > 0 ? Math.min(100, Math.round((previewPaid / previewDetails.totalPayableAmount) * 100)) : 0)
    : (previewAmount > 0 ? Math.min(100, Math.round((previewPaid / previewAmount) * 100)) : 0)
  const previewNextDue = form.type === 'FIXED'
    ? getNextDue(form.startDate, Number(form.paidInstallments) || 0)
    : form.nextDueDate ? new Date(form.nextDueDate) : null

  return (
    <Modal
              onClose={closeModal}
      title={editId ? 'Edit Loan' : 'New Loan'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
        {/* Scrollable Form Fields container */}
        <div className="space-y-4 overflow-y-auto flex-1 scrollbar-none pr-1">
          <input className="input" placeholder="Title (e.g. Gold Loan, Car Loan)" value={form.title} onChange={set('title')} required />

          {/* Selectable Cards for Repayment Type */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase dark:text-gray-400 text-gray-500 tracking-wider">Repayment Mode</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={setType('FIXED')}
                className={`p-3 rounded-2xl border text-left flex flex-col transition-all active:scale-[0.98] ${form.type === 'FIXED' ? 'border-sky-500 bg-sky-500/5 ring-1 ring-sky-500' : 'border-light-border dark:border-dark-border bg-slate-50 dark:bg-dark-card opacity-70'}`}>
                <Calendar size={16} className={form.type === 'FIXED' ? 'text-sky-500' : 'dark:text-gray-400 text-gray-500'} />
                <span className="font-bold text-xs mt-2 block dark:text-white text-slate-800">Fixed EMI</span>
                <span className="text-xs dark:text-gray-500 text-gray-400 mt-0.5 leading-tight">Fixed monthly payment</span>
              </button>
              <button
                type="button"
                onClick={setType('FLEXIBLE')}
                className={`p-3 rounded-2xl border text-left flex flex-col transition-all active:scale-[0.98] ${form.type === 'FLEXIBLE' ? 'border-sky-500 bg-sky-500/5 ring-1 ring-sky-500' : 'border-light-border dark:border-dark-border bg-slate-50 dark:bg-dark-card opacity-70'}`}>
                <Landmark size={16} className={form.type === 'FLEXIBLE' ? 'text-sky-500' : 'dark:text-gray-400 text-gray-500'} />
                <span className="font-bold text-xs mt-2 block dark:text-white text-slate-800">Flexible</span>
                <span className="text-xs dark:text-gray-500 text-gray-400 mt-0.5 leading-tight">Pay any amount, any time</span>
              </button>
            </div>
          </div>

          {/* Interest Tracking Toggle Checkbox */}
          <div className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              id="trackInterest"
              checked={trackInterest}
              onChange={e => {
                setTrackInterest(e.target.checked)
                if (!e.target.checked) {
                  setForm(prev => ({ ...prev, interestRate: '' }))
                }
              }}
              className="w-4 h-4 rounded text-sky-500 border-light-border dark:border-dark-border focus:ring-sky-500 cursor-pointer"
            />
            <label htmlFor="trackInterest" className="text-xs font-semibold dark:text-gray-300 text-slate-700 cursor-pointer select-none">
              Enable Interest Tracking
            </label>
          </div>

          {/* Common main inputs */}
          {trackInterest ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Total Loan Amount</label>
                <input className="input" type="number" min="1" placeholder="₹" value={form.totalAmount} onChange={set('totalAmount')} required />
              </div>
              <div>
                <label className="label">Interest Rate (% p.a.)</label>
                <input className="input" type="number" step="0.01" min="0.01" max="100" placeholder="%" value={form.interestRate} onChange={set('interestRate')} required />
              </div>
            </div>
          ) : (
            <div>
              <label className="label">Total Loan Amount</label>
              <input className="input" type="number" min="1" placeholder="₹" value={form.totalAmount} onChange={set('totalAmount')} required />
            </div>
          )}

          {/* Type-specific inputs */}
          {form.type === 'FIXED' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">EMI / Month</label>
                  <input className="input" type="number" min="1" placeholder="₹" value={form.emiAmount} onChange={set('emiAmount')} required />
                </div>
                <div>
                  <label className="label">Total Months</label>
                  <input className="input" type="number" min="1" placeholder="12" value={form.totalInstallments} onChange={set('totalInstallments')} required />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Start Date</label>
                  <input className="input" type="date" value={form.startDate} onChange={set('startDate')} required />
                </div>
                <div>
                  <label className="label">Already Paid (months)</label>
                  <input className="input" type="number" min="0" placeholder="0"
                    value={form.paidInstallments} onChange={set('paidInstallments')}
                    max={form.totalInstallments || 999} />
                </div>
              </div>
              <p className="text-xs dark:text-gray-500 text-gray-400">EMIs paid prior to tracking</p>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Start Date</label>
                  <input className="input" type="date" value={form.startDate} onChange={set('startDate')} required />
                </div>
                <div>
                  <label className="label">Next Due Date (optional)</label>
                  <input className="input" type="date" value={form.nextDueDate} onChange={set('nextDueDate')} />
                </div>
              </div>
              <div>
                <label className="label">Already Paid (amount)</label>
                <input className="input" type="number" min="0" placeholder="₹0"
                  value={form.paidAmount} onChange={set('paidAmount')}
                  max={form.totalAmount || 999999} />
                <p className="text-xs dark:text-gray-500 text-gray-400 mt-1">Amount paid back prior to tracking</p>
              </div>
            </>
          )}

          <textarea className="input resize-none" rows={2} placeholder="Note (optional)" value={form.note} onChange={set('note')} />

          {/* Live Preview Summary Card */}
          {form.totalAmount && (
            <div className="p-3.5 rounded-2xl dark:bg-dark-bg bg-slate-50 border dark:border-dark-border border-slate-100 flex flex-col space-y-2">
              <div className="flex items-center gap-1 text-xs font-bold text-sky-500 uppercase tracking-wider">
                <Info size={11} /> Live preview
              </div>

              <div className="flex justify-between items-baseline text-xs mt-1">
                <span className="dark:text-gray-400 text-gray-500">Remaining Balance:</span>
                <span className="font-extrabold dark:text-white text-slate-800">{formatCurrency(previewRemaining)}</span>
              </div>

              <div className="flex justify-between text-xs">
                <span className="dark:text-gray-400 text-gray-500">
                  {trackInterest ? 'Total Paid:' : 'Paid:'}
                </span>
                <span className="font-semibold text-secondary">
                  {formatCurrency(previewPaid)} ({previewPct}%)
                </span>
              </div>

              {trackInterest && previewDetails.hasInterest && (
                <div className="pt-1.5 border-t border-dashed dark:border-dark-border border-slate-200 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="dark:text-gray-400 text-gray-500">Principal Amount:</span>
                    <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(previewAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="dark:text-gray-500 text-gray-400">Accrued Interest:</span>
                    <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(previewDetails.accruedInterest)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="dark:text-gray-500 text-gray-400">Total Payable:</span>
                    <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(previewDetails.totalPayableAmount)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t dark:border-dark-border border-slate-100">
                    <span className="dark:text-gray-500 text-gray-400">Principal Paid:</span>
                    <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(previewDetails.principalPaid)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="dark:text-gray-500 text-gray-400">Interest Paid:</span>
                    <span className="font-semibold dark:text-gray-300 text-slate-700">{formatCurrency(previewDetails.interestPaid)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="dark:text-gray-400 text-gray-500">Interest Rate:</span>
                    <span className="font-semibold dark:text-gray-300 text-slate-700">{form.interestRate}% p.a.</span>
                  </div>
                </div>
              )}

              {previewNextDue && (
                <div className="text-xs dark:text-gray-500 text-gray-400 pt-1">
                  Calculated next due: <span className="font-bold dark:text-gray-300 text-slate-700">{formatShortDate(previewNextDue)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer / Submit Button */}
        <div className="pt-3 mt-4 border-t dark:border-dark-border border-slate-100 flex-shrink-0">
          <button type="submit" disabled={saving} className="btn-primary w-full py-2.5 text-sm font-bold shadow-md shadow-sky-500/10">
            {saving ? 'Saving...' : editId ? 'Update Loan' : 'Add Loan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
