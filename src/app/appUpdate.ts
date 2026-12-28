import { registerSW } from 'virtual:pwa-register'

/** Typing or an open sheet: a new version reloads the page, so it waits for the next return to the app. */
const isBusy = () => document.querySelector('[role="dialog"], input:focus, textarea:focus') !== null

/**
 * iOS keeps the installed app in memory and only brings it back, without a page load, so the browser never looks for a
 * new version by itself. Look on every return to the app; `autoUpdate` then installs it and reloads.
 */
export function keepUpToDate(): void {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      document.addEventListener('visibilitychange', () => {
        // offline the check fails; the next return tries again
        if (document.visibilityState === 'visible' && !isBusy()) registration?.update().catch(() => undefined)
      })
    },
  })
}
