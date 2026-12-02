import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { NAV_GROUPS, isActivePath } from './navItems'

/** Bottom sheet listing every page that has no tab of its own, grouped as in the sidebar. */
export default function MoreSheet({ unreadCount, onClose }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const sheet = useRef(null)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    sheet.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const go = (path) => { onClose(); navigate(path) }
  const groups = NAV_GROUPS.map(g => ({ ...g, items: g.items.filter(i => !i.tab) })).filter(g => g.items.length)

  return (
    <div className="fixed inset-0 z-[60] lg:hidden" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />
      <div ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label="More"
        onClick={e => e.stopPropagation()}
        className="absolute bottom-0 inset-x-0 max-h-[85vh] overflow-y-auto rounded-t-3xl dark:bg-dark-card bg-white border-t dark:border-dark-border border-light-border p-4 outline-none animate-slideUp"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-bold dark:text-white text-slate-800">More</h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="w-11 h-11 rounded-xl flex items-center justify-center dark:text-gray-400 text-slate-500 hover:bg-slate-500/10">
            <X size={20} />
          </button>
        </div>
        {groups.map(group => (
          <section key={group.title} className="mt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider dark:text-gray-400 text-slate-500 mb-1.5 px-1">{group.title}</h3>
            <ul className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
              {group.items.map(item => {
                const active = isActivePath(pathname, item.path)
                const Icon = item.icon
                return (
                  <li key={item.path}>
                    <button type="button" onClick={() => go(item.path)} aria-current={active ? 'page' : undefined}
                      className={`w-full min-h-[56px] flex items-center gap-3 px-3 py-2 rounded-2xl text-left border transition-colors ${
                        active ? 'border-sky-500/40 bg-sky-500/10' : 'dark:border-dark-border border-light-border hover:bg-slate-500/5'}`}>
                      <span className="relative w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center flex-shrink-0">
                        <Icon size={18} aria-hidden="true" />
                        {item.path === '/notifications' && unreadCount > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-danger text-white text-xs font-bold flex items-center justify-center">
                            {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold dark:text-white text-slate-800">{item.label}</span>
                        <span className="block text-xs dark:text-gray-400 text-slate-500 truncate">{item.help}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
