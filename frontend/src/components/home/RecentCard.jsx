import { Clock } from 'lucide-react'
import HomeCard from './HomeCard'
import ExpenseCard from '../ExpenseCard'
import EmptyState from '../common/EmptyState'
import { ExpenseCardSkeleton } from '../Skeleton'

export default function RecentCard({ expenses, loading, onSeeAll, onAdd }) {
  return (
    <HomeCard title="Recent transactions" icon={Clock} action="See all" onAction={onSeeAll} testId="recent">
      <div className="space-y-3">
        {loading && !expenses.length
          ? Array(3).fill(0).map((_, i) => <ExpenseCardSkeleton key={i} />)
          : !expenses.length
            ? <EmptyState icon={Clock} title="No transactions yet" description="Add your first expense or income to get started."
                actionLabel="Add transaction" onAction={onAdd} />
            : expenses.slice(0, 4).map((e, i) => <ExpenseCard key={e.id || e._id || i} expense={e} />)}
      </div>
    </HomeCard>
  )
}
