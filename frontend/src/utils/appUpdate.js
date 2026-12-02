// The service worker activates a new release as soon as it is downloaded (skipWaiting +
// clients.claim), but a page that is already open keeps running the old code. Reload once
// when the new worker takes over, so nobody keeps using a stale screen after a release.

const isEditing = () => {
  const el = document.activeElement
  return Boolean(el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))
    || Boolean(document.querySelector('[role="dialog"]'))
}

export function reloadOnAppUpdate() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  const sw = navigator.serviceWorker
  // With no controller yet, the first takeover is the first install, not an update: skip only that one.
  let firstInstall = !sw.controller
  let reloading = false

  const reload = () => {
    if (reloading) return
    reloading = true
    window.location.reload()
  }

  sw.addEventListener('controllerchange', () => {
    if (firstInstall) {
      firstInstall = false
      return
    }
    // Don't throw away something the person is typing; reload when they next leave the app.
    if (document.visibilityState === 'visible' && isEditing()) {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') reload() })
      return
    }
    reload()
  })

  // An installed app can stay open for days; look for a new release whenever it comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sw.getRegistration().then(reg => reg?.update()).catch(() => {})
  })
}
