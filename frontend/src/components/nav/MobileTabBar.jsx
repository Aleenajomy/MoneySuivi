import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LayoutGrid } from 'lucide-react'
import { MORE_ITEMS, TAB_ITEMS, isActivePath } from './navItems'
import MoreSheet from './MoreSheet'

function Tab({ item, active, onClick }) {
  const Icon = item.icon
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'page' : undefined}
      className="flex-1 min-w-0 min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-xl select-none active:scale-95 transition-transform">
      <span className={`flex items-center justify-center w-11 h-7 rounded-full transition-colors ${active ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-gray-400'}`}>
        <Icon size={20} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
      </span>
      <span className={`text-xs whitespace-nowrap ${active ? 'font-semibold text-sky-600 dark:text-sky-400' : 'font-medium text-slate-600 dark:text-gray-400'}`}>
        {item.short || item.label}
      </span>
    </button>
  )
}

/** Phone navigation: four destinations, Add in the middle, and everything else under More. */
export default function MobileTabBar({ unreadCount }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreActive = MORE_ITEMS.some(i => isActivePath(pathname, i.path))
  const [home, history, add, plan] = TAB_ITEMS

  return (
    <>
      <nav aria-label="Mobile Bottom Navigation"
        className="bottom-nav lg:hidden bg-white/95 dark:bg-dark-card/95 backdrop-blur-lg border-t border-slate-200/80 dark:border-dark-border shadow-[0_-4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.25)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="flex items-center w-full max-w-lg mx-auto px-1 h-[64px]">
          <Tab item={home} active={isActivePath(pathname, home.path)} onClick={() => navigate(home.path)} />
          <Tab item={history} active={isActivePath(pathname, history.path)} onClick={() => navigate(history.path)} />
          <div className="flex-1 flex justify-center">
            <button type="button" onClick={() => navigate(add.path)} aria-label={add.label}
              aria-current={isActivePath(pathname, add.path) ? 'page' : undefined}
              className="w-14 h-14 -mt-6 rounded-full gradient-blue text-white shadow-lg shadow-sky-500/30 flex items-center justify-center active:scale-95 transition-transform ring-4 ring-white dark:ring-dark-card">
              <add.icon size={26} strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>
          <Tab item={plan} active={isActivePath(pathname, plan.path)} onClick={() => navigate(plan.path)} />
          <button type="button" onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-expanded={moreOpen}
            aria-current={moreActive ? 'page' : undefined}
            className="flex-1 min-w-0 min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-xl select-none active:scale-95 transition-transform">
            <span className={`relative flex items-center justify-center w-11 h-7 rounded-full ${moreActive ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-gray-400'}`}>
              <LayoutGrid size={20} strokeWidth={moreActive ? 2.4 : 1.9} aria-hidden="true" />
              {unreadCount > 0 && <span className="absolute top-0 right-1.5 w-2.5 h-2.5 rounded-full bg-danger ring-2 ring-white dark:ring-dark-card" aria-hidden="true" />}
            </span>
            <span className={`text-xs ${moreActive ? 'font-semibold text-sky-600 dark:text-sky-400' : 'font-medium text-slate-600 dark:text-gray-400'}`}>More</span>
          </button>
        </div>
      </nav>
      {moreOpen && <MoreSheet unreadCount={unreadCount} onClose={() => setMoreOpen(false)} />}
    </>
  )
}
