import { useState } from 'react'
import { Settings } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { ScreenHeader } from '@/components/layout/ScreenHeader'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Fab } from '@/components/ui/Fab'
import { EmptyState, SkeletonCard } from '@/components/ui/Feedback'
import { GroupHeader } from '@/components/ui/GroupHeader'
import { SegmentedTabs } from '@/components/ui/SegmentedTabs'
import { useItems } from '@/features/items/api'
import { InstallHint } from '@/features/settings/InstallHint'
import { formatLongDate, todayBerlin, weekdayShort } from '@/lib/dates'
import { trackerSections, type SectionKey, type TrackerFilter } from '@/lib/rules/tracker'
import { AddForm } from './AddForm'
import { TrackerRow } from './TrackerRow'

const FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'work', label: 'Работа' },
  { value: 'study', label: 'Учёба' },
] as const

const TITLE: Record<SectionKey, string> = {
  late: 'Срок прошёл',
  today: 'Сегодня',
  week: 'Ближайшие 7 дней',
  later: 'Дальше',
  undated: 'Без срока',
  old: 'Давно прошло',
  done: 'Сделано за неделю',
}

/** The app: one list of work tasks and study deadlines, nearest first. The filter lives in the address. */
export function TrackerScreen() {
  const today = todayBerlin()
  const items = useItems()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const [toggled, setToggled] = useState<string[]>([])
  const param = params.get('show')
  const filter: TrackerFilter = param === 'work' || param === 'study' ? param : 'all'

  // long tails start folded; without a date is open where one area is on screen
  const isOpen = (key: SectionKey) => {
    const folded = key === 'old' || key === 'done' || (key === 'undated' && filter === 'all')
    return toggled.includes(`${filter}:${key}`) ? folded : !folded
  }
  const toggle = (key: SectionKey) => {
    const k = `${filter}:${key}`
    setToggled(toggled.includes(k) ? toggled.filter((x) => x !== k) : [...toggled, k])
  }

  const sections = trackerSections(items.data ?? [], filter, today)
  const nothingDated = !sections.some((s) => s.key === 'late' || s.key === 'today' || s.key === 'week' || s.key === 'later')

  return (
    <>
      <ScreenHeader
        eyebrow={`${weekdayShort(today)}, ${formatLongDate(today)}`}
        title="Дедлайны"
        right={
          <Link to="/settings" aria-label="Настройки" className="flex size-11 flex-none items-center justify-center rounded-full bg-sub text-ink active:bg-line2">
            <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        }
      />
      <InstallHint compact />
      <SegmentedTabs label="Что показать" segments={FILTERS} value={filter} onChange={(v) => setParams(v === 'all' ? {} : { show: v }, { replace: true })} />
      {items.isPending ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : items.data === undefined ? (
        <EmptyState title="Не удалось загрузить">Проверь сеть — данные подтянутся сами.</EmptyState>
      ) : (
        <>
          {nothingDated && <EmptyState title="Сроков впереди нет">Новый дедлайн — через «+».</EmptyState>}
          {sections.map((s) => (
            <section key={s.key} aria-label={TITLE[s.key]} className="flex flex-col gap-2">
              <GroupHeader title={TITLE[s.key]} count={s.items.length} open={isOpen(s.key)} onToggle={() => toggle(s.key)} />
              {isOpen(s.key) && s.items.map((i) => <TrackerRow key={i.id} item={i} today={today} />)}
            </section>
          ))}
        </>
      )}
      <Fab onClick={() => setAdding(true)} />
      <BottomSheet open={adding} onClose={() => setAdding(false)} label="Новый дедлайн">
        <AddForm initialSphere={filter === 'study' ? 'study' : 'work'} onDone={() => setAdding(false)} />
      </BottomSheet>
    </>
  )
}
