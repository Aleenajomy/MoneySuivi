export const PERIODS = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'all_time', label: 'All Time' },
]

export const periodLabelOf = (key) => PERIODS.find(p => p.key === key)?.label || 'This Month'

export default function PeriodSelector({ value, onChange }) {
  return (
    <div className="flex gap-1 p-1 rounded-2xl dark:bg-dark-card bg-slate-100 border dark:border-dark-border border-light-border" role="radiogroup" aria-label="Period">
      {PERIODS.map(p => (
        <button
          key={p.key}
          type="button"
          role="radio"
          aria-checked={value === p.key}
          onClick={() => onChange(p.key)}
          className={`flex-1 min-h-[40px] py-2 rounded-xl text-xs font-semibold transition-all ${
            value === p.key
              ? 'gradient-blue text-white shadow-sm'
              : 'dark:text-gray-400 text-gray-500 hover:dark:text-gray-200 hover:text-gray-700'
          } min-h-[44px]`}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
