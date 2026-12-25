import { ERFOLG_TYPE, STUDY_DEADLINE_TYPES } from '../constants'
import { addDaysISO, daysBetween, formatWeekdayDate, todayBerlin, type ISODate } from '../dates'
import { formatTime } from '../format'
import { BURNING_HORIZON_DAYS, countdown, isItemDone, isItemOpen, isUpcoming, type Chip, type ItemLike } from './items'
import { isWorkStalled } from './work'

export type TrackerFilter = 'all' | 'work' | 'study'

export type TrackerItem = ItemLike & {
  sphere: string
  title: string
  type: string | null
  area: string | null
  priority: string | null
  source_id: string | null
  data_status: string | null
  is_fixed: boolean | null
  sort_order: number
}

/** Exams and term papers matter even before their date is known. */
const ALWAYS_TRACKED: readonly string[] = ['Тест', 'Экзамен', 'Hausarbeit']

/** The day that counts: the deadline, or the day the event takes place. */
export function trackedDate(i: Pick<ItemLike, 'due_date' | 'happens_on'>): ISODate | null {
  return i.due_date ?? i.happens_on ?? null
}

/**
 * Rule 42: which study items are real deadlines or important tasks. An explicit choice on the card (`is_fixed`) wins.
 * Otherwise: tests, exams and Hausarbeiten always; with a date — HA, Орга, untyped items, rows of the sheet
 * «Дедлайны и тесты» and a «Задача» whose date is officially confirmed. Lectures, tutorials, checks and preparation
 * are the study plan, not deadlines.
 */
export function isTrackedStudy(i: Pick<TrackerItem, 'type' | 'due_date' | 'happens_on' | 'source_id' | 'data_status' | 'is_fixed'>): boolean {
  if (i.is_fixed !== null) return i.is_fixed
  if (i.type !== null && ALWAYS_TRACKED.includes(i.type)) return true
  if (trackedDate(i) === null) return false
  if (i.type === null || (STUDY_DEADLINE_TYPES as readonly string[]).includes(i.type)) return true
  if (i.source_id?.startsWith('study:dl:')) return true
  return i.type === 'Задача' && i.data_status === 'confirmed'
}

/** Everything the app shows: every work task (recorded Erfolge are not tasks) and the study items of rule 42. */
export function isTracked(i: TrackerItem): boolean {
  if (i.sphere === 'work') return i.type !== ERFOLG_TYPE
  return i.sphere === 'study' && isTrackedStudy(i)
}

/** Open study items rule 42 leaves out, dated ones first — the list in Настройки, so nothing disappears silently. */
export function hiddenStudy<T extends TrackerItem>(items: readonly T[]): T[] {
  return items
    .filter((i) => i.sphere === 'study' && isItemOpen(i) && !isTrackedStudy(i))
    .sort((a, b) => (trackedDate(a) ?? '9999').localeCompare(trackedDate(b) ?? '9999') || a.sort_order - b.sort_order)
}

export type SectionKey = 'late' | 'today' | 'week' | 'later' | 'undated' | 'old' | 'done'
export type Section<T> = { key: SectionKey; items: T[] }

/** Deadlines missed longer ago than this fold away: probably done or no longer relevant. */
export const OLD_AFTER_DAYS = 14
export const DONE_DAYS = 7

const PRIORITY: Record<string, number> = { Hoch: 0, Mittel: 1, Niedrig: 3 }
const priorityRank = (i: TrackerItem) => (i.priority ? (PRIORITY[i.priority] ?? 2) : 2)
const timeOf = (i: TrackerItem) => (i.due_date ? i.due_time : i.happens_time) ?? '99'

function byDate(a: TrackerItem, b: TrackerItem): number {
  return trackedDate(a)!.localeCompare(trackedDate(b)!) || timeOf(a).localeCompare(timeOf(b)) || priorityRank(a) - priorityRank(b) || a.sort_order - b.sort_order
}

/** Without a date: what is in progress first, then by priority; waiting, blocked, parked and not started yet — last. */
function undatedRank(i: TrackerItem, today: ISODate): number {
  if (isWorkStalled(i.status) || isUpcoming(i, today)) return 20
  return (i.status === 'In Arbeit' ? 0 : 10) + priorityRank(i)
}

/** Rule 43: the one list — missed, today, the next 7 days, later, without a date, long missed, done. Empty sections drop out. */
export function trackerSections<T extends TrackerItem>(items: readonly T[], filter: TrackerFilter, today: ISODate): Section<T>[] {
  const list = items.filter((i) => isTracked(i) && (filter === 'all' || i.sphere === filter))
  const open = list.filter((i) => isItemOpen(i))
  const dated = open.filter((i) => trackedDate(i) !== null).sort(byDate)
  const inDays = (i: T) => daysBetween(today, trackedDate(i)!)
  const doneSince = addDaysISO(today, -(DONE_DAYS - 1))
  const sections: Section<T>[] = [
    { key: 'late', items: dated.filter((i) => inDays(i) < 0 && inDays(i) >= -OLD_AFTER_DAYS) },
    { key: 'today', items: dated.filter((i) => inDays(i) === 0) },
    { key: 'week', items: dated.filter((i) => inDays(i) > 0 && inDays(i) <= 7) },
    { key: 'later', items: dated.filter((i) => inDays(i) > 7) },
    {
      key: 'undated',
      items: open.filter((i) => trackedDate(i) === null).sort((a, b) => undatedRank(a, today) - undatedRank(b, today) || a.sort_order - b.sort_order),
    },
    { key: 'old', items: dated.filter((i) => inDays(i) < -OLD_AFTER_DAYS).reverse() },
    {
      key: 'done',
      items: list
        .filter((i) => isItemDone(i) && i.done_at !== null && todayBerlin(new Date(i.done_at)) >= doneSince)
        .sort((a, b) => b.done_at!.localeCompare(a.done_at!)),
    },
  ]
  return sections.filter((s) => s.items.length > 0)
}

/** The date chip: always the date and how far it is; amber from 3 days before, red once a deadline passed. */
export function trackerChip(i: TrackerItem, today: ISODate): Chip | null {
  if (!isItemOpen(i)) return null
  const date = trackedDate(i)
  if (date === null) return isUpcoming(i, today) ? { kind: 'from', text: `с ${formatWeekdayDate(i.starts_on!)}` } : null
  const time = i.due_date ? i.due_time : i.happens_time
  const at = time ? ` ${formatTime(time)}` : ''
  const text = date === today ? `Сегодня${at}` : `${formatWeekdayDate(date)}${at} · ${countdown(date, today)}`
  if (date < today) return { kind: i.due_date ? 'late' : 'clock', text }
  if (date <= addDaysISO(today, BURNING_HORIZON_DAYS)) return { kind: 'hot', text }
  return { kind: i.due_date ? 'flag' : 'clock', text }
}
