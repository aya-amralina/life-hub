import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet } from 'react-router'
import { useAuth } from '@/app/authContext'
import { flush, usePendingChanges } from '@/app/offlineQueue'
import { useOnline } from '@/app/online'
import { useKeepReminders } from '@/app/push'
import { useRejectedWrites } from '@/app/rejectedWrites'
import { useToast } from '@/app/toastContext'
import { OfflinePill, SkeletonCard } from '@/components/ui/Feedback'
import { plural } from '@/lib/format'

/** Authenticated frame: 16px gutters, one 560px column. */
export function AppShell() {
  const { session, loading } = useAuth()
  if (loading) {
    return (
      <main className="mx-auto flex max-w-[560px] flex-col gap-4 px-4 pt-20">
        <SkeletonCard />
        <SkeletonCard />
      </main>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  return <Shell />
}

/** Signed-in frame: the offline queue runs only with a session. */
function Shell() {
  // a failed write is never silent
  useRejectedWrites()
  useKeepReminders()
  const online = useOnline()
  const pending = usePendingChanges()
  const qc = useQueryClient()
  const toast = useToast()
  // send the offline queue: at start, when the network is back, when the app comes to the front
  useEffect(() => {
    const send = () =>
      void flush(qc).then(({ sent, dropped }) => {
        if (dropped) toast({ text: `${dropped} ${plural(dropped, ['изменение не принято', 'изменения не приняты', 'изменений не принято'])} сервером — проверь последние отметки` })
        else if (sent) toast({ text: `Отправлено изменений: ${sent}` })
      })
    send()
    const onVisible = () => document.visibilityState === 'visible' && send()
    window.addEventListener('online', send)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', send)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [qc, toast])

  return (
    <main
      className="pt-safe mx-auto flex max-w-[560px] flex-col gap-4 px-4"
      // room for «+» (56 + gaps) above the last row
      style={{ paddingBottom: 'calc(var(--safe-b) + 96px)' }}
    >
      {(!online || pending > 0) && (
        <div className="pt-4">
          <OfflinePill>
            {online
              ? `Отправляю ${pending} ${plural(pending, ['изменение', 'изменения', 'изменений'])}…`
              : pending > 0
                ? `Офлайн · ${pending} ${plural(pending, ['изменение ждёт', 'изменения ждут', 'изменений ждут'])} сети`
                : 'Офлайн · изменения отправятся, когда появится сеть'}
          </OfflinePill>
        </div>
      )}
      <Outlet />
    </main>
  )
}
