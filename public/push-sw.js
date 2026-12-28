// Loaded into the Workbox service worker (vite.config.ts → importScripts): shows a push and opens its page on tap.
self.addEventListener('push', (event) => {
  let n = {}
  try {
    n = event.data.json().notification
  } catch {
    // iOS takes the permission away for a push that shows nothing
  }
  const { title = 'Life Hub', navigate = '/', ...options } = n
  event.waitUntil(self.registration.showNotification(title, { icon: '/icons/icon-192.png', ...options, data: { url: navigate } }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      for (const w of windows) {
        try {
          await w.focus()
          return await w.navigate(url)
        } catch {
          // this window cannot be steered — try the next one or open a new one
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
