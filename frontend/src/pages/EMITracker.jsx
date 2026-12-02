import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Coins, Landmark as LoanIcon, Repeat, ChevronRight } from 'lucide-react'
import { useEMI } from '../context/EMIContext'
import { formatCurrency, formatShortDate, getLoanDetails } from '../utils/constants'
import PageHeader from '../components/common/PageHeader'
import EmptyState from '../components/common/EmptyState'
import EMICard from '../components/emi/EMICard'
import LoanForm from '../components/emi/LoanForm'
import { getNextDue } from '../components/emi/loanDates'

export default function EMITracker() {
  const navigate = useNavigate()
  const { emis, loading, fetchEMIs, payInstallment, deleteEMI, deletePayment } = useEMI()

  // Dashboard navigation states
  const [activeTab, setActiveTab] = useState('active')
  const [editing, setEditing] = useState(null) // a loan, or {} for a new one

  useEffect(() => { fetchEMIs() }, [fetchEMIs])

  const openAdd = () => setEditing({})
  const openEdit = (emi) => setEditing(emi)

  const activeLoans = emis.filter(e => e.active)
  const completedLoans = emis.filter(e => !e.active)
  const displayedLoans = activeTab === 'active' ? activeLoans : completedLoans

  // Calculate live aggregate summary of ACTIVE loans
  const totalBorrowed = activeLoans.reduce((sum, e) => sum + e.totalAmount, 0)
  const activeDetails = activeLoans.map(e => getLoanDetails(e))
  const totalPaid = activeDetails.reduce((sum, d) => sum + d.amountPaid, 0)
  const totalOutstanding = activeDetails.reduce((sum, d) => sum + d.remainingBalance, 0)
  const totalPayableAll = activeDetails.reduce((sum, d) => sum + d.totalPayableAmount, 0)
  const overallProgress = totalPayableAll > 0 ? Math.round((totalPaid / totalPayableAll) * 100) : 0

  // Earliest active next due date
  const nextDueDate = activeLoans
    .map(e => e.nextDueDate ? new Date(e.nextDueDate) : e.type === 'FIXED' ? getNextDue(e.startDate, e.paidInstallments) : null)
    .filter(Boolean)
    .sort((a, b) => a - b)[0]

  return (
    <div className="space-y-6">
      {/* Header section */}
      <PageHeader
        title="Loans & EMIs"
        subtitle="Manage your debts and flexible repayments"
        actions={
          <button
            onClick={openAdd}
            className="w-11 h-11 rounded-xl bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center transition-all active:scale-95 shadow-md shadow-sky-500/20"
            aria-label="Add Loan"
          >
            <Plus size={20} />
          </button>
        }
      />

      <button
        type="button"
        onClick={() => navigate('/recurring')}
        className="card w-full p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all"
      >
        <span className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center flex-shrink-0">
            <Repeat size={18} />
          </span>
          <span>
            <span className="block text-sm font-bold dark:text-white text-slate-800">Recurring Payments</span>
            <span className="block text-xs dark:text-gray-400 text-slate-500">Rent, subscriptions: view, edit or stop</span>
          </span>
        </span>
        <ChevronRight size={18} className="dark:text-gray-500 text-slate-400 flex-shrink-0" />
      </button>

      {/* Live Aggregate Summary Card */}
      {activeLoans.length > 0 && (
        <div className="relative overflow-hidden rounded-3xl p-5 mb-6 shadow-xl text-white tracking-tight"
          style={{ background: 'linear-gradient(135deg, #0284C7 0%, #0EA5E9 50%, #38BDF8 100%)' }}>
          <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/5" />
          <div className="absolute -bottom-12 -left-6 w-28 h-28 rounded-full bg-white/5" />

          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-xs uppercase font-bold text-cyan-100 tracking-wider">Total Outstanding Debt</p>
              <h2 className="text-3xl font-black mt-1 tabular-nums">{formatCurrency(totalOutstanding)}</h2>
            </div>
            <Coins className="w-7 h-7 text-cyan-100" />
          </div>

          <div className="h-2 bg-white/20 rounded-full overflow-hidden mb-4">
            <div className="h-full bg-white rounded-full transition-all duration-500" style={{ width: `${overallProgress}%` }} />
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-white/10 text-xs">
            <div>
              <p className="text-cyan-100 text-xs">Total Borrowed</p>
              <p className="font-extrabold mt-0.5 tabular-nums">{formatCurrency(totalBorrowed)}</p>
            </div>
            <div>
              <p className="text-cyan-100 text-xs">Paid Back</p>
              <p className="font-extrabold mt-0.5 tabular-nums">{formatCurrency(totalPaid)}</p>
            </div>
            <div>
              <p className="text-cyan-100 text-xs">Next Due</p>
              <p className="font-extrabold mt-0.5">{nextDueDate ? formatShortDate(nextDueDate) : 'N/A'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tabs segment */}
      <div className="segmented-control p-1 gap-1 mb-5">
        <button
          onClick={() => setActiveTab('active')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'active' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-500 dark:text-gray-400'} min-h-[44px]`}>
          Active ({activeLoans.length})
        </button>
        <button
          onClick={() => setActiveTab('completed')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'completed' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-500 dark:text-gray-400'} min-h-[44px]`}>
          Completed ({completedLoans.length})
        </button>
      </div>

      {/* Dynamic Loans List */}
      {loading ? (
        <div className="space-y-4">
          {Array(3).fill(0).map((_, i) => <div key={i} className="h-32 rounded-3xl dark:bg-dark-card bg-light-card animate-pulse" />)}
        </div>
      ) : (
        <>
          {displayedLoans.length === 0 ? (
            <EmptyState
              icon={LoanIcon}
              title={`No ${activeTab} loans found`}
              description={activeTab === 'active' ? 'Add a loan to track repayments and progress.' : 'Completed loans will appear here once settled.'}
              actionLabel={activeTab === 'active' ? 'Add First Loan' : undefined}
              onAction={activeTab === 'active' ? openAdd : undefined}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedLoans.map(emi => (
                <EMICard key={emi.id || emi._id} emi={emi} onPay={payInstallment} onDelete={deleteEMI} onEdit={openEdit} onDeletePayment={deletePayment} />
              ))}
            </div>
          )
        }
        </>
      )}

      {editing && <LoanForm emi={editing.id ? editing : null} onClose={() => setEditing(null)} />}
    </div>
  )
}
