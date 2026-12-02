import { useState, useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { UserCircle, LogOut, Sun, Moon, ChevronLeft, ChevronRight, Bell } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useNotification } from '../context/NotificationContext'
import { useTheme } from '../context/ThemeContext'
import { motion } from 'framer-motion'
import { subscribeUserToPush } from '../utils/pushManager'
import { registerFcmToken, setupForegroundListener } from '../services/firebase'
import toast from 'react-hot-toast'
import { isInstalledApp } from '../utils/platform'
import InstallBanner from './InstallBanner'
import MobileTabBar from './nav/MobileTabBar'
import { NAV_GROUPS, isActivePath, pageTitle } from './nav/navItems'

export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { unreadCount, fetchNotifications } = useNotification()
  const { mode, toggle } = useTheme()
  
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  useEffect(() => {
    // Push notifications belong to the installed app only, never to a browser tab.
    if (user && isInstalledApp()) {
      // 1. Existing Web Push subscription (preserves compatibility)
      subscribeUserToPush()

      // 2. Firebase Cloud Messaging registration (non-blocking)
      registerFcmToken().catch(() => {})

      // 3. Foreground message listener (toast notification + badge refresh)
      const unsubscribe = setupForegroundListener((payload) => {
        const title = payload.notification?.title || payload.data?.title || 'MoneySuivi Alert'
        const body = payload.notification?.body || payload.data?.body || ''
        const url = payload.data?.url || '/'

        toast(
          (t) => (
            <div
              className="cursor-pointer flex flex-col gap-0.5"
              onClick={() => {
                toast.dismiss(t.id)
                if (url && url !== '/') navigate(url)
              }}
            >
              <span className="font-bold text-xs text-slate-800 dark:text-white">{title}</span>
              {body && <span className="text-xs text-gray-500 dark:text-gray-400 leading-tight">{body}</span>}
            </div>
          ),
          { icon: '🔔', duration: 4500 }
        )

        fetchNotifications?.()
      })

      return () => {
        if (typeof unsubscribe === 'function') unsubscribe()
      }
    }
  }, [user, navigate, fetchNotifications])

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      logout()
      navigate('/login')
    }
  }

  return (
    <div className="flex min-h-screen dark:bg-dark-bg bg-light-bg transition-colors duration-300 overflow-x-hidden w-full">

      {/* ── PWA Install Banner ──────────────────────────────────── */}
      <InstallBanner />

      {/* ── Desktop Sidebar ───────────────────────────────────────── */}
      <aside className={`sidebar border-r dark:border-dark-border border-light-border transition-all duration-300 hidden lg:flex flex-col fixed left-0 top-0 h-screen z-50
        ${sidebarCollapsed ? 'w-20' : 'w-60'}`}>
        
        {/* Collapse toggle button */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="flex items-center justify-center w-11 h-11 rounded-full border dark:border-dark-border border-light-border dark:bg-dark-card bg-white dark:text-gray-400 text-gray-500 hover:text-sky-500 transition-colors absolute -right-3.5 top-5 z-50 shadow-sm"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* Logo */}
        <div
          onClick={() => navigate('/')}
          className="flex items-center gap-3 px-5 py-5 border-b dark:border-dark-border border-light-border overflow-hidden h-[73px] flex-shrink-0 cursor-pointer"
        >
          <img
            src="/logo.png?v=2"
            alt="MoneySuivi Logo"
            className="w-9 h-9 rounded-xl object-contain shadow-md shadow-sky-500/20 flex-shrink-0 transition-transform duration-200 hover:scale-105"
          />
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="min-w-0"
            >
              <p className="font-black text-sm dark:text-white text-slate-800 tracking-tight">MoneySuivi</p>
              <p className="text-xs dark:text-gray-500 text-gray-400">Finance Tracker</p>
            </motion.div>
          )}
        </div>

        <nav className="flex-1 px-3 py-2 overflow-y-auto scrollbar-none" aria-label="Main">
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.title || 'main'} className={gi ? 'mt-3' : ''}>
              {group.title && (sidebarCollapsed
                ? <div className="mx-3 mb-2 border-t dark:border-dark-border border-light-border" aria-hidden="true" />
                : <p className="px-3 mb-1 text-xs font-semibold uppercase tracking-wider dark:text-gray-500 text-slate-400">{group.title}</p>)}
              <div className="space-y-0.5">
                {group.items.map(({ path, icon: Icon, label, primary }) => {
                  const isActive = isActivePath(location.pathname, path)
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() => navigate(path)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={sidebarCollapsed ? label : undefined}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-left transition-all duration-200 text-sm font-medium relative
                        ${primary
                          ? 'gradient-blue text-white shadow-md hover:shadow-lg my-1'
                          : isActive
                            ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                            : 'dark:text-gray-400 text-slate-600 hover:dark:bg-dark-border hover:bg-light-muted hover:dark:text-gray-200 hover:text-slate-800'
                        }`}
                      title={sidebarCollapsed ? label : undefined}
                    >
                      <span className="relative flex-shrink-0">
                        <Icon size={18} strokeWidth={isActive || primary ? 2.5 : 1.8} aria-hidden="true" />
                        {path === '/notifications' && unreadCount > 0 && (
                          <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-xs font-bold flex items-center justify-center shadow-sm">
                            {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                        )}
                      </span>
                      {!sidebarCollapsed && <span className="truncate">{label}</span>}
                      {isActive && !primary && <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-md gradient-blue" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className={`px-3 py-3 border-t dark:border-dark-border border-light-border flex-shrink-0 flex items-center gap-1 ${sidebarCollapsed ? 'flex-col' : ''}`}>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 px-2 rounded-xl transition-all dark:hover:bg-dark-border hover:bg-light-muted text-left"
            title={sidebarCollapsed ? user?.name : undefined}
            aria-label={sidebarCollapsed ? 'Profile' : undefined}
          >
            <span className="w-8 h-8 rounded-xl gradient-blue flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm" aria-hidden="true">
              {user?.name?.[0]?.toUpperCase() || <UserCircle size={16} />}
            </span>
            {!sidebarCollapsed && (
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold dark:text-gray-200 text-slate-700 truncate">{user?.name || 'User'}</span>
                <span className="block text-xs dark:text-gray-500 text-gray-400 truncate">{user?.email}</span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            title="Logout"
            className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-xl text-danger hover:bg-danger/10 transition-colors"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* ── Main Content Container ───────────────────────────────── */}
      <div className={`main-content-container flex-1 w-full min-w-0 flex flex-col min-h-screen transition-all duration-300 ml-0
        ${sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-60'}`}>
        {/* ── Top Navbar ─────────────────────────────────────────── */}
        <header className="sticky top-0 z-40 w-full h-[73px] dark:bg-dark-bg/85 bg-light-bg/85 backdrop-blur-md border-b dark:border-dark-border border-light-border flex items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* Mobile Branding (Visible on mobile & tablet < 1024px, hidden on desktop >= 1024px) */}
            <div className="flex lg:hidden items-center gap-2.5 cursor-pointer" onClick={() => navigate('/')}>
              <img
                src="/logo.png?v=2"
                alt="MoneySuivi Logo"
                className="w-8 h-8 rounded-xl object-contain shadow-md shadow-sky-500/20 flex-shrink-0"
              />
              <span className="font-black text-sm dark:text-white text-slate-800 tracking-tight">MoneySuivi</span>
            </div>

            {/* Desktop Active Page Title (Visible on desktop >= 1024px) */}
            <div className="hidden lg:flex items-center gap-2 min-w-0">
              <span className="text-base font-bold dark:text-white text-slate-800 tracking-tight truncate">
                {pageTitle(location.pathname)}
              </span>
            </div>
          </div>

          {/* Quick Actions & Profiles */}
          <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
            {/* Theme Toggle (Desktop only) */}
            <button
              onClick={toggle}
              className="hidden lg:flex w-11 h-11 items-center justify-center rounded-xl dark:bg-dark-card bg-white border dark:border-dark-border border-light-border dark:text-gray-400 text-gray-500 hover:text-sky-500 transition-colors"
              title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle Theme"
            >
              {mode === 'dark' ? <Sun size={18} className="text-yellow-400" /> : <Moon size={18} className="text-sky-500" />}
            </button>

            {/* Alerts (Visible always) */}
            <button
              onClick={() => navigate('/notifications')}
              className="w-11 h-11 flex items-center justify-center rounded-xl dark:bg-dark-card bg-white border dark:border-dark-border border-light-border dark:text-gray-400 text-gray-500 hover:text-sky-500 transition-colors relative"
              title="Alerts"
              aria-label="Alerts"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-danger ring-2 dark:ring-dark-bg ring-light-bg" />
              )}
            </button>

            {/* Mobile Profile Avatar → navigates to Profile page (mobile < 1024px only) */}
            <button
              onClick={() => navigate('/profile')}
              className="flex lg:hidden w-11 h-11 rounded-xl gradient-blue items-center justify-center text-white font-bold text-sm shadow-sm active:scale-95 transition-transform"
              title="Go to Profile"
              aria-label="Go to Profile"
            >
              {user?.name?.[0]?.toUpperCase() || <UserCircle size={16} />}
            </button>
          </div>
        </header>

        {/* ── Main Scrollable Workspace ──────────────────────────── */}
        <main className="flex-1 w-full max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 pb-28 lg:pb-12">
          <Outlet />
        </main>

        <MobileTabBar unreadCount={unreadCount} />
      </div>
    </div>
  )
}
