import { BarChart3 } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { formatCurrency } from '../../utils/constants'

export default function AnalyticsView({ contacts }) {
  const withBalance = contacts.filter(c => Math.abs(c.balance) >= 1)
  const lenders  = contacts.filter(c => c.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 8)
  const debtors  = contacts.filter(c => c.balance < 0).sort((a, b) => a.balance - b.balance).slice(0, 8)

  const totalLent     = contacts.reduce((s, c) => c.balance > 0 ? s + c.balance : s, 0)
  const totalBorrowed = contacts.reduce((s, c) => c.balance < 0 ? s + Math.abs(c.balance) : s, 0)
  const settled       = contacts.filter(c => Math.abs(c.balance) < 1).length

  const chartData = withBalance.slice(0, 8).map(c => ({
    name: c.name.split(' ')[0],
    amount: Math.abs(c.balance),
    color: c.balance > 0 ? '#10b981' : '#f43f5e',
  }))

  if (contacts.length === 0) {
    return (
      <div className="text-center py-20">
        <BarChart3 size={36} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
        <p className="text-sm font-bold dark:text-gray-300 text-slate-700">No data yet</p>
        <p className="text-xs dark:text-gray-500 text-gray-400 mt-1">Add people and entries to see who owes what</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'To Receive', value: formatCurrency(totalLent),     color: 'text-emerald-500' },
          { label: 'To Pay',     value: formatCurrency(totalBorrowed),  color: 'text-rose-500' },
          { label: 'Settled',    value: `${settled} people`,            color: 'text-sky-500' },
        ].map(k => (
          <div key={k.label} className="card p-3 border dark:border-dark-border border-light-border text-center">
            <p className="text-xs dark:text-gray-500 text-gray-400 font-bold uppercase tracking-wide">{k.label}</p>
            <p className={`text-sm font-black mt-1 ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Bar Chart */}
      {chartData.length > 0 && (
        <div className="card p-5 border dark:border-dark-border border-light-border">
          <p className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-widest mb-4">Who owes what</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barSize={28}>
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip
                formatter={v => formatCurrency(v)}
                contentStyle={{ borderRadius: 12, fontSize: 12, border: 'none', background: '#1e293b', color: '#fff' }}
              />
              <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                {chartData.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-2 justify-center">
            <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-500"><span className="w-2 h-2 rounded-full bg-emerald-500" />They owe you</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-rose-500"><span className="w-2 h-2 rounded-full bg-rose-500" />You owe them</span>
          </div>
        </div>
      )}

      {/* Top Lists */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { title: 'Top People Who Owe You', list: lenders,  color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
          { title: 'Top People You Owe',     list: debtors,  color: 'text-rose-500',    bg: 'bg-rose-500/10' },
        ].map(section => (
          <div key={section.title} className="card p-4 border dark:border-dark-border border-light-border">
            <p className="text-xs font-bold dark:text-gray-500 text-gray-400 uppercase tracking-widest mb-3">{section.title}</p>
            {section.list.length === 0 ? (
              <p className="text-xs dark:text-gray-600 text-gray-400 text-center py-4">None</p>
            ) : section.list.map((c, i) => (
              <div key={c.id} className="flex items-center gap-2 py-1.5">
                <span className="text-xs font-black dark:text-gray-500 text-gray-400 w-4">#{i + 1}</span>
                <div className={`w-7 h-7 rounded-lg ${section.bg} flex items-center justify-center text-xs font-black ${section.color}`}>
                  {c.name[0].toUpperCase()}
                </div>
                <span className="text-xs font-bold dark:text-gray-200 text-slate-700 flex-1 truncate">{c.name}</span>
                <span className={`text-xs font-black ${section.color}`}>{formatCurrency(Math.abs(c.balance))}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
