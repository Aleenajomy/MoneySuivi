import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, PiggyBank, TrendingUp } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useBudget } from '../context/BudgetContext'
import { useExpense } from '../context/ExpenseContext'
import { useEMI } from '../context/EMIContext'
import { useNetWorth } from '../context/NetWorthContext'
import { todayLocal } from '../utils/dates'
import PeriodSelector, { periodLabelOf } from '../components/common/PeriodSelector'
import StatCard from '../components/common/StatCard'
import { StatCardSkeleton } from '../components/Skeleton'
import BalanceCard, { AccountsModal, balancesOf } from '../components/home/BalanceCard'
import UpcomingCard from '../components/home/UpcomingCard'
import RecentCard from '../components/home/RecentCard'
import BudgetsCard from '../components/home/BudgetsCard'
import SpendingCard from '../components/home/SpendingCard'
import DailySpendAlert from '../components/home/DailySpendAlert'

// Shown once a day, the first time Home has today's expenses loaded.
const useDailySpend = (expenses, loading) => {
  const [amount, setAmount] = useState(0)
  useEffect(() => {
    if (loading || !Array.isArray(expenses) || !expenses.length) return
    const today = todayLocal()
    if (localStorage.getItem('dailyAlertShownDate') === today) return
    const total = expenses
      .filter(e => e?.type === 'expense' && e.expenseDate && String(e.expenseDate).slice(0, 10) === today)
      .reduce((t, e) => t + Number(e.amount || 0), 0)
    if (total > 0) {
      setAmount(total)
      localStorage.setItem('dailyAlertShownDate', today)
    }
  }, [loading, expenses])
  // Stable, because the alert restarts its auto-close timer whenever onClose changes.
  return [amount, useCallback(() => setAmount(0), [])]
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { analytics, expenses, loading, loadingAnalytics, fetchExpenses, fetchAnalytics } = useExpense()
  const { budgets, fetchBudgets } = useBudget()
  const { emis, fetchEMIs } = useEMI()
  const { summary, fetchNetWorth } = useNetWorth()
  const [period, setPeriod] = useState('this_month')
  const [showAccounts, setShowAccounts] = useState(false)
  const [todaySpend, closeDailySpend] = useDailySpend(expenses, loading)

  useEffect(() => { fetchAnalytics(period) }, [fetchAnalytics, period])
  useEffect(() => {
    fetchExpenses({ page: 1 })
    fetchBudgets()
    fetchEMIs()
    fetchNetWorth()
  }, [fetchExpenses, fetchBudgets, fetchEMIs, fetchNetWorth])

  const income = Number(analytics?.totalIncome ?? 0)
  const spent = Number(analytics?.totalExpense ?? 0)
  const saved = income - spent
  const savingsRate = income > 0 ? Math.max(0, Math.round((saved / income) * 100)) : 0
  const balances = balancesOf(analytics)
  const periodLabel = periodLabelOf(period)
  const firstName = user?.name?.split(' ')[0]

  return (
    <div className="page space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight dark:text-white text-slate-800">
          Hello{firstName ? <>, <span className="text-gradient-blue">{firstName}</span></> : ''}
        </h1>
        <p className="text-sm dark:text-gray-400 text-slate-500">Here’s where your money stands.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="space-y-5">
          <BalanceCard balances={balances} loading={loadingAnalytics} onShowAll={() => setShowAccounts(true)} />
          <PeriodSelector value={period} onChange={setPeriod} />
          <div className="grid grid-cols-2 gap-3">
            {loadingAnalytics ? Array(4).fill(0).map((_, i) => <StatCardSkeleton key={i} />) : (
              <>
                <StatCard label="Income" subtext={periodLabel} amount={income} icon={ArrowDownRight} tone="secondary" onClick={() => navigate('/add?type=income')} />
                <StatCard label="Spent" subtext={periodLabel} amount={spent} icon={ArrowUpRight} tone="danger" onClick={() => navigate('/add?type=expense')} />
                <StatCard label="Saved" subtext={income > 0 ? `${savingsRate}% of income` : periodLabel} amount={saved} icon={PiggyBank}
                  tone={saved >= 0 ? 'info' : 'danger'} onClick={() => navigate('/planner')} />
                <StatCard label="Net worth" subtext="Own − owe" amount={Number(summary?.netWorth ?? 0)} icon={TrendingUp}
                  tone={(summary?.netWorth ?? 0) >= 0 ? 'secondary' : 'danger'} onClick={() => navigate('/networth')} />
              </>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <UpcomingCard emis={Array.isArray(emis) ? emis : []}
            recurring={Array.isArray(analytics?.upcomingRecurring) ? analytics.upcomingRecurring : []}
            onOpenLoans={() => navigate('/emis')} onOpenRecurring={() => navigate('/recurring')} />
          <RecentCard expenses={Array.isArray(expenses) ? expenses : []} loading={loading}
            onSeeAll={() => navigate('/history')} onAdd={() => navigate('/add')} />
        </div>

        <div className="space-y-5">
          <BudgetsCard budgets={Array.isArray(budgets) ? budgets : []} onManage={() => navigate('/budgets')} />
          <SpendingCard analytics={analytics} loading={loadingAnalytics} periodLabel={periodLabel} onDetails={() => navigate('/analytics')} />
        </div>
      </div>

      {showAccounts && <AccountsModal balances={balances} onClose={() => setShowAccounts(false)} />}
      {todaySpend > 0 && <DailySpendAlert amount={todaySpend} onClose={closeDailySpend} />}
    </div>
  )
}
