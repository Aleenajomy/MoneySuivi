import { PieChart as PieIcon } from 'lucide-react'
import { PieChart, Pie, Cell } from 'recharts'
import HomeCard from './HomeCard'
import { CATEGORY_COLORS, formatCurrency } from '../../utils/constants'

export default function SpendingCard({ analytics, loading, periodLabel, onDetails }) {
  const data = (analytics?.categorySpending || []).map(item => ({
    name: item._id, value: Number(item.total), color: CATEGORY_COLORS[item._id] || '#0EA5E9',
  }))
  const total = data.reduce((t, d) => t + d.value, 0)

  return (
    <HomeCard title={`Spending · ${periodLabel}`} icon={PieIcon} action="Details" onAction={onDetails} testId="spending">
      {loading ? (
        <div className="h-[150px] rounded-xl dark:bg-dark-bg bg-light-muted animate-pulse" />
      ) : !data.length ? (
        <p className="text-sm dark:text-gray-400 text-slate-500 py-4">No spending yet for this period.</p>
      ) : (
        <div className="flex items-center gap-4">
          <div className="relative w-[136px] h-[136px] flex-shrink-0" aria-hidden="true">
            <PieChart width={136} height={136}>
              <Pie data={data} cx="50%" cy="50%" innerRadius={44} outerRadius={64} dataKey="value" paddingAngle={3} startAngle={90} endAngle={-270}>
                {data.map(d => <Cell key={d.name} fill={d.color} stroke="transparent" />)}
              </Pie>
            </PieChart>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-xs dark:text-gray-400 text-slate-500">Total</p>
              <p className="text-sm font-bold dark:text-white text-slate-800 tabular-nums">{formatCurrency(total)}</p>
            </div>
          </div>
          <ul className="flex-1 min-w-0 space-y-2">
            {data.slice(0, 5).map(d => (
              <li key={d.name} className="flex items-center gap-2 text-sm">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} aria-hidden="true" />
                <span className="flex-1 min-w-0 truncate dark:text-gray-300 text-slate-600">{d.name}</span>
                <span className="font-semibold tabular-nums dark:text-white text-slate-800">{Math.round((d.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </HomeCard>
  )
}
