import { useState } from 'react'
import { Repeat, Trash2, Utensils, Bus, ShoppingBag, Receipt, Tv, Banknote, HeartPulse, Briefcase, TrendingUp, Gift, CircleDot, ArrowRightLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useExpense } from '../context/ExpenseContext'
import { CATEGORY_COLORS, formatCurrency, formatShortDate } from '../utils/constants'
import ConfirmDialog from './ConfirmDialog'

// "Other" is stored with an internal accountType (UPI on older entries, Bank on newer ones),
// so show the payment method the user actually picked.
const accountLabel = (expense) =>
  expense.paymentMethod === 'Other' ? 'Other' : expense.accountType || expense.paymentMethod

export default function ExpenseCard({ expense, showActions = false }) {
  const navigate = useNavigate()
  const { deleteExpense } = useExpense()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const isIncome = expense.type === 'income'
  const isTransfer = expense.type === 'transfer'
  const color = CATEGORY_COLORS[expense.category] || '#0066FF'

  const ICONS = {
    Food: Utensils, Travel: Bus, Shopping: ShoppingBag, Bills: Receipt,
    Entertainment: Tv, Salary: Banknote, Healthcare: HeartPulse,
    Freelance: Briefcase, Investment: TrendingUp, Gift, Other: CircleDot,
  }
  const Icon = isTransfer ? ArrowRightLeft : ICONS[expense.category] || CircleDot

  const handleDelete = (e) => {
    e.stopPropagation()
    setConfirmDelete(true)
  }

  return (
    <div
      onClick={() => navigate(`/edit/${expense.id || expense._id}`)}
      className="flex items-center gap-3 py-3 px-2 rounded-xl border-b dark:border-dark-border/60 border-slate-100/90 cursor-pointer hover:dark:bg-white/5 hover:bg-slate-50 transition-colors animate-fadeIn"
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: `${color}18`, color }}
      >
        <Icon size={18} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <p className="font-semibold dark:text-white text-slate-800 text-sm truncate">{expense.title}</p>
          {expense.recurring && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/10 text-sky-500 text-[10px] font-bold uppercase">
              <Repeat size={10} />
              {expense.recurringType}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs dark:text-gray-400 text-slate-500">
            {isTransfer ? `${expense.fromAccountType} to ${expense.toAccountType}` : expense.category}
          </span>
          <span className="w-1 h-1 rounded-full dark:bg-gray-700 bg-slate-300" />
          <span className="text-xs dark:text-gray-400 text-slate-500">{formatShortDate(expense.expenseDate)}</span>
        </div>
        {expense.recurring && expense.nextRunDate && (
          <p className="text-[10px] text-sky-500 mt-0.5 font-medium">Next: {formatShortDate(expense.nextRunDate)}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="text-right">
          <p className={`font-bold text-sm tabular-nums ${isTransfer ? 'text-sky-500' : isIncome ? 'text-secondary' : 'text-danger'}`}>
            {isTransfer ? '' : isIncome ? '+' : '-'}{formatCurrency(expense.amount)}
          </p>
          <p className="text-[10px] dark:text-gray-400 text-slate-400 mt-0.5">{isTransfer ? 'Transfer' : accountLabel(expense)}</p>
        </div>
        {showActions && (
          <button
            type="button"
            onClick={handleDelete}
            aria-label={`Delete ${expense.title}`}
            className="w-10 h-10 -my-1 rounded-lg flex items-center justify-center dark:text-gray-400 text-slate-500 hover:text-danger hover:bg-danger/10 transition-colors"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        variant="delete"
        title="Delete Transaction?"
        message={`"${expense.title}" will be permanently deleted.`}
        confirmText="Delete"
        onConfirm={() => { setConfirmDelete(false); deleteExpense(expense.id || expense._id) }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
