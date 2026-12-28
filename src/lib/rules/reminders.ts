import { addDaysISO, formatWeekdayDate, type ISODate } from '../dates.js'
import { formatTime } from '../format.js'
import { trackedDate, trackerSections, type TrackerItem } from './tracker.js'

export const REMIND_DAYS = 2
const MAX_LINES = 8

/** Rule 47: what the morning reminder is about — everything open in the list whose date is in REMIND_DAYS days. */
export function remindersDue<T extends TrackerItem>(items: readonly T[], today: ISODate): T[] {
  const day = addDaysISO(today, REMIND_DAYS)
  return trackerSections(items, 'all', today)
    .filter((s) => s.key !== 'done')
    .flatMap((s) => s.items)
    .filter((i) => trackedDate(i) === day)
}

export type PushMessage = { title: string; body: string; path: string }

const cut = (s: string) => (s.length > 100 ? `${s.slice(0, 99)}…` : s)

/** One notification a day; a tap opens the only deadline, or the list when there are several. */
export function reminderMessage(due: readonly TrackerItem[], today: ISODate): PushMessage | null {
  if (due.length === 0) return null
  const lines = due.slice(0, MAX_LINES).map((i) => {
    const time = i.due_date ? i.due_time : i.happens_time
    // «GLET HA 3 Abgabe» already names the subject
    const area = i.area && !i.title.includes(i.area) ? cut(i.area) : null
    return [cut(i.title), area, time && formatTime(time)].filter(Boolean).join(' · ')
  })
  if (due.length > MAX_LINES) lines.push(`и ещё ${due.length - MAX_LINES}`)
  return {
    title: `Через 2 дня, ${formatWeekdayDate(addDaysISO(today, REMIND_DAYS))}`,
    body: lines.join('\n'),
    path: due.length === 1 ? `/item/${due[0]!.id}` : '/',
  }
}
