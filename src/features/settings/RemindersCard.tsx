import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { disablePush, enablePush, readPushState, sendTestPush, type PushState } from '@/app/push'
import { useToast } from '@/app/toastContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'

const KEY = ['pushState']

const HINT: Record<PushState['kind'], string> = {
  on: 'Утром, за 2 дня до дедлайна по работе или учёбе, придёт уведомление на это устройство.',
  off: 'Утром, за 2 дня до дедлайна по работе или учёбе, пришлю уведомление на это устройство.',
  install: 'На iPhone уведомления приходят только в приложение с экрана «Домой». Открой его оттуда — здесь появится переключатель.',
  unsupported: 'Этот браузер не умеет присылать уведомления.',
  denied: 'Уведомления запрещены. Разреши их в настройках телефона: Уведомления → Life Hub.',
  notReady: 'Отправка ещё не настроена на сервере.',
}

/** Настройки → Напоминания: on / off for this device and a trial notification (rule 47). */
export function RemindersCard() {
  const qc = useQueryClient()
  const toast = useToast()
  const state = useQuery({ queryKey: KEY, queryFn: readPushState, gcTime: 0, staleTime: 0, networkMode: 'always' })
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const run = async (job: () => Promise<void>) => {
    setBusy(true)
    setProblem(null)
    try {
      await job()
    } catch {
      setProblem('Не получилось — проверь сеть и попробуй ещё раз.')
    } finally {
      setBusy(false)
      void qc.invalidateQueries({ queryKey: KEY })
    }
  }

  const s = state.data
  const toggle = (on: boolean) => {
    if (busy) return
    void run(async () => {
      if (!on) return disablePush()
      if (s?.kind === 'off' && (await enablePush(s.publicKey)) === 'on') toast({ text: 'Напоминания включены' })
    })
  }

  return (
    <Card>
      <div className="flex items-center gap-3">
        <h2 className="m-0 flex-1 text-base font-semibold">Напоминания</h2>
        {(s?.kind === 'on' || s?.kind === 'off') && <Switch label="Напоминания о дедлайнах" checked={s.kind === 'on'} onChange={toggle} />}
      </div>
      <p className="m-0 text-cap text-ink2">{s ? HINT[s.kind] : state.isError ? 'Не удалось проверить — нет связи с сервером.' : 'Проверяю…'}</p>
      {s?.kind === 'on' && (
        <Button
          variant="secondary"
          disabled={busy}
          icon={<Bell size={20} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() =>
            void run(async () => {
              await sendTestPush()
              toast({ text: 'Отправлено — придёт через несколько секунд' })
            })
          }
        >
          Прислать пробное
        </Button>
      )}
      {problem && <p className="m-0 text-cap text-ink2" role="alert">{problem}</p>}
    </Card>
  )
}
