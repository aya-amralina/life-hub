import { useState } from 'react'
import { ChevronRight, GraduationCap, Settings } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { ScreenHeader } from '@/components/layout/ScreenHeader'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Fab } from '@/components/ui/Fab'
import { EmptyState, SkeletonCard } from '@/components/ui/Feedback'
import { GroupHeader } from '@/components/ui/GroupHeader'
import { SegmentedTabs } from '@/components/ui/SegmentedTabs'
import { SortableList } from '@/components/ui/SortableList'
import { useItems, useReorderItems, type Item } from '@/features/items/api'
import { InstallHint } from '@/features/settings/InstallHint'
import { formatLongDate, todayBerlin, weekdayShort } from '@/lib/dates'
import { isQueueSection, OPEN_WORK_STATUSES, queueLane, studyDeadlines, trackerSections, workSections, type SectionKey, type TrackerFilter } from '@/lib/rules/tracker'
import { examQuestions } from '@/lib/rules/exams'
import { isPlaced, queueMove } from '@/lib/rules/queue'
import { AddForm } from './AddForm'
import { ExamQuestion } from './ExamQuestion'
import { TrackerRow } from './TrackerRow'

const FILTERS = [
  { value: 'all', label: 'Все' },
  { value: 'work', label: 'Работа' },
  { value: 'study', label: 'Учёба' },
] as const

const isStatus = (key: SectionKey) => (OPEN_WORK_STATUSES as readonly string[]).includes(key)

/** Sections of the status view are named by the status itself. */
const TITLE: Partial<Record<SectionKey, string>> = {
  soon: 'Скоро дедлайн',
  late: 'Срок прошёл',
  today: 'Сегодня',
  week: 'Ближайшие 7 дней',
  later: 'Дальше',
  undated: 'Без срока',
  old: 'Давно прошло',
  done: 'Сделано за неделю',
}

/** The app: one list of work tasks and study deadlines, nearest first; «Работа» goes by status (rule 44). The filter lives in the address. */
export function TrackerScreen() {
  const today = todayBerlin()
  const items = useItems()
  const reorder = useReorderItems()
  const [params, setParams] = useSearchParams()
  const [adding, setAdding] = useState(false)
  const [toggled, setToggled] = useState<string[]>([])
  const param = params.get('show')
  const filter: TrackerFilter = param === 'work' || param === 'study' ? param : 'all'

  // long tails start folded; without a date is open where one area is on screen
  const isOpen = (key: SectionKey) => {
    const folded = key === 'old' || key === 'done' || key === 'Geparkt' || (key === 'undated' && filter === 'all')
    return toggled.includes(`${filter}:${key}`) ? folded : !folded
  }
  const toggle = (key: SectionKey) => {
    const k = `${filter}:${key}`
    setToggled(toggled.includes(k) ? toggled.filter((x) => x !== k) : [...toggled, k])
  }

  const sections = filter === 'work' ? workSections(items.data ?? [], today) : trackerSections(items.data ?? [], filter, today)
  const steps = new Map(studyDeadlines(items.data ?? []).map((d) => [d.item.id, d.steps]))
  const questions = filter === 'work' ? [] : examQuestions(items.data ?? [], today)
  const nothingDated = filter === 'work' ? sections.length === 0 : !sections.some((s) => s.key === 'late' || s.key === 'today' || s.key === 'week' || s.key === 'later')

  // until the first move, one line says that rows can be moved
  const hintAt = (items.data ?? []).some(isPlaced) ? undefined : sections.find((s) => isQueueSection(s.key) && isOpen(s.key) && s.items.length > 1)?.key
  const move = (list: Item[], from: number, to: number) => {
    const places = queueMove(list, from, to)
    if (places.length > 0) reorder.mutate(places.map(({ id, sort_order }) => ({ id, patch: { sort_order } })))
  }
  const row = (key: SectionKey, i: Item, movable = false) => <TrackerRow key={i.id} item={i} today={today} steps={steps.get(i.id)} showStatus={!isStatus(key)} movable={movable} />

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
      {filter !== 'work' && (
        <Link to="/admission" className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-card px-4 text-ink no-underline active:bg-sub">
          <GraduationCap size={20} strokeWidth={1.75} className="flex-none text-study" aria-hidden="true" />
          <span className="flex-1 text-base">Допуск к экзаменам</span>
          <ChevronRight size={20} strokeWidth={1.75} className="flex-none text-ink3" aria-hidden="true" />
        </Link>
      )}
      {items.isPending ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : items.data === undefined ? (
        <EmptyState title="Не удалось загрузить">Проверь сеть — данные подтянутся сами.</EmptyState>
      ) : (
        <>
          {questions.map((q) => (
            <ExamQuestion key={q.exam.id} question={q} today={today} />
          ))}
          {nothingDated && <EmptyState title={filter === 'work' ? 'Рабочих задач нет' : 'Сроков впереди нет'}>Новый дедлайн — через «+».</EmptyState>}
          {sections.map((s) => (
            <section key={s.key} aria-label={TITLE[s.key] ?? s.key} className="flex flex-col gap-2">
              <GroupHeader title={TITLE[s.key] ?? s.key} lang={isStatus(s.key) ? 'de' : undefined} count={s.items.length} open={isOpen(s.key)} onToggle={() => toggle(s.key)} />
              {isOpen(s.key) && s.key === hintAt && <p className="m-0 text-cap text-ink2">Удерживай задачу и перетащи — так можно собрать свою очередь.</p>}
              {isOpen(s.key) &&
                (isQueueSection(s.key) ? (
                  <SortableList items={s.items} lane={(i) => queueLane(s.key, i, today)} onMove={(from, to) => move(s.items, from, to)}>
                    {(i) => row(s.key, i, true)}
                  </SortableList>
                ) : (
                  s.items.map((i) => row(s.key, i))
                ))}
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
