import { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link } from 'react-router'
import { useToast } from '@/app/toastContext'
import { ScreenHeader } from '@/components/layout/ScreenHeader'
import { Button } from '@/components/ui/Button'
import { EmptyState, SkeletonCard } from '@/components/ui/Feedback'
import { GroupHeader } from '@/components/ui/GroupHeader'
import { useItems, useUpdateItem, type Item } from '@/features/items/api'
import { formatWeekdayDate } from '@/lib/dates'
import { hiddenStudy, trackedDate } from '@/lib/rules/tracker'

/** Настройки → «Скрыто из учёбы»: what rules 42 and 45 do not count as a deadline; one tap brings an item back. */
export function HiddenStudyScreen() {
  const items = useItems()
  const [open, setOpen] = useState<string[]>([])
  const list = hiddenStudy(items.data ?? [])
  const dated = list.filter((i) => trackedDate(i) !== null)
  const undated = list.filter((i) => trackedDate(i) === null)
  const subjects = [...new Set(undated.map((i) => i.area ?? 'Без предмета'))].sort((a, b) => a.localeCompare(b, 'de'))

  return (
    <>
      <ScreenHeader
        title="Скрыто из учёбы"
        left={
          <Link to="/settings" aria-label="Назад" className="mt-0.5 flex size-11 flex-none items-center justify-center rounded-xl border border-line2 text-ink active:bg-sub">
            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        }
      />
      <p className="m-0 text-cap text-ink2">Лекции, повторение, подготовка и отдельные шаги задач — всё, что не похоже на настоящий дедлайн. Если что-то спряталось зря, верни его в список.</p>
      {items.isPending ? (
        <SkeletonCard />
      ) : list.length === 0 ? (
        <EmptyState title="Ничего не скрыто">Все открытые пункты учёбы — в списке дедлайнов.</EmptyState>
      ) : (
        <>
          {dated.length > 0 && (
            <section aria-label="С датой" className="flex flex-col gap-2">
              <h2 className="m-0 text-base font-semibold">
                С датой <span className="text-cap font-normal text-ink2 tabular-nums">{dated.length}</span>
              </h2>
              {dated.map((i) => (
                <HiddenRow key={i.id} item={i} />
              ))}
            </section>
          )}
          {subjects.map((s) => {
            const rows = undated.filter((i) => (i.area ?? 'Без предмета') === s)
            const shown = open.includes(s)
            return (
              <section key={s} aria-label={s} className="flex flex-col gap-2">
                <GroupHeader title={s} lang="de" count={rows.length} open={shown} onToggle={() => setOpen(shown ? open.filter((x) => x !== s) : [...open, s])} />
                {shown && rows.map((i) => <HiddenRow key={i.id} item={i} />)}
              </section>
            )
          })}
        </>
      )}
    </>
  )
}

function HiddenRow({ item }: { item: Item }) {
  const update = useUpdateItem()
  const toast = useToast()
  const date = trackedDate(item)
  const bringBack = () => {
    const before = item.is_fixed
    // a promise, not mutate's onSuccess: the row disappears at once, and callbacks of an unmounted row do not run
    update.mutateAsync({ id: item.id, patch: { is_fixed: true } }).then(
      () => toast({ text: 'Теперь в списке', actionLabel: 'Отменить', onAction: () => update.mutate({ id: item.id, patch: { is_fixed: before } }) }),
      () => {}, // useRejectedWrites says it
    )
  }
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-card py-2 pr-1 pl-4">
      <div className="min-w-0 flex-1">
        <div lang="de" className="text-base [overflow-wrap:anywhere]">
          {item.title}
        </div>
        <div className="text-cap text-ink2 tabular-nums">{[date && item.area, item.type, item.backup_for && 'запасной термин', date && formatWeekdayDate(date)].filter(Boolean).join(' · ')}</div>
      </div>
      <Button variant="quiet" className="flex-none" aria-label={`Вернуть: ${item.title}`} onClick={bringBack}>
        Вернуть
      </Button>
    </div>
  )
}
