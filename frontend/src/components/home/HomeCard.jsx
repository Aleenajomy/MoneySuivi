/** A titled Home section with one optional link-style action. */
export default function HomeCard({ title, icon: Icon, action, onAction, children, testId }) {
  return (
    <section className="card p-4 sm:p-5" aria-label={title} data-testid={testId}>
      <header className="flex items-center justify-between gap-3 mb-3">
        <h2 className="flex items-center gap-2 text-sm font-bold dark:text-white text-slate-800">
          <span className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center" aria-hidden="true">
            <Icon size={16} />
          </span>
          {title}
        </h2>
        {action && (
          <button type="button" onClick={onAction}
            className="min-h-[44px] px-3 -mr-2 rounded-xl text-sm font-semibold text-sky-600 dark:text-sky-400 hover:bg-sky-500/10">
            {action}
          </button>
        )}
      </header>
      {children}
    </section>
  )
}
