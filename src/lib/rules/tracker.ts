import { ERFOLG_TYPE, STUDY_DEADLINE_TYPES, type WorkStatus } from '../constants.js'
import { addDaysISO, daysBetween, formatWeekdayDate, todayBerlin, type ISODate } from '../dates.js'
import { formatTime, plural } from '../format.js'
import { BURNING_HORIZON_DAYS, countdown, isItemDone, isItemOpen, isUpcoming, type Chip, type ItemLike } from './items.js'
import { withoutSatExams } from './exams.js'
import { byQueue } from './queue.js'
import { isWorkStalled } from './work.js'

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
  updated_at: string
  /** when the item got its status; undefined while the base does not record it */
  status_since?: string | null
  /** second exam date: the first attempt, its result and when to ask again (rule 46) */
  backup_for?: string | null
  passed?: boolean | null
  result_ask_on?: ISODate | null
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

/** Types whose plan is a chain of steps to one submission; tests, exams and Орга are separate events. */
const TERM_PAPER = 'Hausarbeit'
const STEP_TYPES: readonly string[] = ['Задача', 'HA', TERM_PAPER]
/** Which assignment a step belongs to: «HA 9», «Übungsblatt 9», «A4». */
const HOMEWORK = /(?<![\p{L}\d])(?:HA|Hausaufgabe|Übungsblatt|Blatt)\s?-?(\d+)(?![\p{L}\d])/iu
const ASSIGNMENT = /(?<![\p{L}\d])(\p{Lu}{1,8})\s?-?(\d+)(?![\p{L}\d])/u
const SUBMISSION = /submission|abgabe|abgeben|einreichen|сда(ть|ча|ю)/i
const PREPARATION =
  /подготов|реш(ить|ать|ение)|разобрать|разбор|прочита|читать|посмотреть|начать|старт|повтор|сделать|написать|проверить|оформ|vorbereit|lesen|lösen|bearbeiten|rechnen|anfangen|wiederhol|durchgehen|schreiben/i
/** Has its own date even inside an assignment. */
const OWN_EVENT = /(?<!\p{L})(lab|labor|checkpoint)(?!\p{L})/iu
/** A preparation step without a number belongs to the next assignment of the subject this close. */
const STEP_REACH_DAYS = 14

function assignment({ title, type }: TrackerItem): string | null {
  if (type === TERM_PAPER) return TERM_PAPER
  const homework = HOMEWORK.exec(title)
  if (homework) return `HA ${homework[1]}`
  const m = ASSIGNMENT.exec(title)
  return m && `${m[1]}${m[1]!.length > 1 ? ' ' : ''}${m[2]}`
}

const isPreparation = (i: TrackerItem) => PREPARATION.test(i.title) && !SUBMISSION.test(i.title)

/** `steps` — what is folded into `item`; `title` — how the list names it. */
export type Deadline<T> = { item: T; title: string; steps: T[] }
type Group<T> = { code: string | null; items: T[]; date: ISODate }

/**
 * Rule 45: a study assignment is one row, its name and its deadline. «Задача», HA, Hausarbeit and untyped items of one subject belong
 * together when they carry one number («A4», «HA 3»), or are due the same day, or are preparation («решить», «lesen») for
 * the next deadline. The submission step stands for all, else the last open one. Two numbers never merge; labs,
 * checkpoints, tests, exams, Орга and items with an explicit choice on the card (`is_fixed`) stand on their own.
 */
export function studyDeadlines<T extends TrackerItem>(items: readonly T[]): Deadline<T>[] {
  const subjects = new Map<string | null, T[]>()
  for (const i of items) {
    if (i.sphere !== 'study' || i.is_fixed !== null || i.due_date === null || !isTrackedStudy(i)) continue
    if ((i.type !== null && !STEP_TYPES.includes(i.type)) || (OWN_EVENT.test(i.title) && !SUBMISSION.test(i.title))) continue
    subjects.set(i.area, [...(subjects.get(i.area) ?? []), i])
  }
  return [...subjects.values()].flatMap((list) => groupSteps(list).map(toDeadline))
}

function groupSteps<T extends TrackerItem>(list: readonly T[]): Group<T>[] {
  const groups = new Map<string, Group<T>>()
  for (const i of [...list].sort((a, b) => a.due_date!.localeCompare(b.due_date!) || a.sort_order - b.sort_order)) {
    const code = assignment(i)
    // a Hausarbeit has no number: rows of one day are one paper, another day may be another paper
    const key = code === TERM_PAPER || code === null ? `${code} ${i.due_date!}` : code
    const group = groups.get(key) ?? { code, items: [], date: i.due_date! }
    group.items.push(i)
    group.date = i.due_date!
    groups.set(key, group)
  }
  const all = [...groups.values()].sort((a, b) => a.date.localeCompare(b.date))
  const merged = new Set<Group<T>>()
  // earliest first, so a chain of preparation days walks up to the deadline
  for (const g of all) {
    const target = all.find((o) => {
      if (o === g || merged.has(o) || (g.code !== null && o.code !== null && g.code !== o.code)) return false
      const days = daysBetween(g.date, o.date)
      if (days === 0) return g.code === null
      return days > 0 && days <= STEP_REACH_DAYS && g.items.every(isPreparation)
    })
    if (!target) continue
    target.items.unshift(...g.items)
    target.code ??= g.code
    merged.add(g)
  }
  return all.filter((g) => !merged.has(g))
}

function toDeadline<T extends TrackerItem>({ code, items }: Group<T>): Deadline<T> {
  const last = (test: (i: T) => boolean) => items.filter(test).at(-1)
  const alive = (i: T) => isItemOpen(i) || isItemDone(i)
  const item = last((i) => alive(i) && SUBMISSION.test(i.title)) ?? last((i) => isItemOpen(i)) ?? last(alive) ?? items.at(-1)!
  // a title that already is the name of the assignment stays: «Online-HA 9 (Kap 17–18)»
  const plain = items.length === 1 && !isPreparation(item) && !(item.type === 'Задача' && code !== null)
  const name = code ?? (items.some((i) => i.type === 'HA') ? 'HA' : null)
  return { item, title: plain ? item.title : [item.area, name, 'Abgabe'].filter(Boolean).join(' '), steps: items.filter((i) => i !== item) }
}

/** The list with every chain of steps replaced by its one deadline. */
function foldSteps<T extends TrackerItem>(items: readonly T[]): T[] {
  const deadlines = studyDeadlines(items)
  const titles = new Map(deadlines.map((d) => [d.item.id, d.title]))
  const steps = new Set(deadlines.flatMap((d) => d.steps.map((s) => s.id)))
  return items.filter((i) => !steps.has(i.id)).map((i) => (titles.has(i.id) ? { ...i, title: titles.get(i.id)! } : i))
}

/** Everything the app shows: every work task (recorded Erfolge are not tasks) and the study items of rule 42. */
export function isTracked(i: TrackerItem): boolean {
  if (i.sphere === 'work') return i.type !== ERFOLG_TYPE
  return i.sphere === 'study' && isTrackedStudy(i)
}

/** Open study items rule 42 leaves out and the steps rule 45 folds into a deadline, dated ones first — the list in Настройки, so nothing disappears silently. */
export function hiddenStudy<T extends TrackerItem>(items: readonly T[]): T[] {
  const steps = new Set(studyDeadlines(items).flatMap((d) => d.steps.map((s) => s.id)))
  return items
    .filter((i) => i.sphere === 'study' && isItemOpen(i) && (!isTrackedStudy(i) || steps.has(i.id)))
    .sort((a, b) => (trackedDate(a) ?? '9999').localeCompare(trackedDate(b) ?? '9999') || a.sort_order - b.sort_order)
}

/** Work statuses in the order of the status view. */
export const OPEN_WORK_STATUSES = ['In Arbeit', 'Im Review', 'Offen', 'Wartet auf Antwort', 'Blockiert', 'Geparkt'] as const satisfies readonly WorkStatus[]
export type OpenWorkStatus = (typeof OPEN_WORK_STATUSES)[number]

export type SectionKey = 'late' | 'today' | 'week' | 'later' | 'undated' | 'old' | 'done' | 'soon' | OpenWorkStatus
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

/** Waiting, blocked, parked and not started yet: the tail of «Без срока», also when the queue is set by hand. */
const isIdle = (i: TrackerItem, today: ISODate) => isWorkStalled(i.status) || isUpcoming(i, today)

/** Without a date: what is in progress first, then by priority; idle ones last. */
function undatedRank(i: TrackerItem, today: ISODate): number {
  if (isIdle(i, today)) return 20
  return (i.status === 'In Arbeit' ? 0 : 10) + priorityRank(i)
}

function doneLately<T extends TrackerItem>(list: readonly T[], today: ISODate): T[] {
  const since = addDaysISO(today, -(DONE_DAYS - 1))
  return list
    .filter((i) => isItemDone(i) && i.done_at !== null && todayBerlin(new Date(i.done_at)) >= since)
    .sort((a, b) => b.done_at!.localeCompare(a.done_at!))
}

/** Rule 43: the one list — missed, today, the next 7 days, later, without a date, long missed, done. Empty sections drop out. */
export function trackerSections<T extends TrackerItem>(items: readonly T[], filter: TrackerFilter, today: ISODate): Section<T>[] {
  const list = foldSteps(withoutSatExams(items, today)).filter((i) => isTracked(i) && (filter === 'all' || i.sphere === filter))
  const open = list.filter((i) => isItemOpen(i))
  const dated = open.filter((i) => trackedDate(i) !== null).sort(byDate)
  const inDays = (i: T) => daysBetween(today, trackedDate(i)!)
  const sections: Section<T>[] = [
    { key: 'late', items: dated.filter((i) => inDays(i) < 0 && inDays(i) >= -OLD_AFTER_DAYS) },
    { key: 'today', items: dated.filter((i) => inDays(i) === 0) },
    { key: 'week', items: dated.filter((i) => inDays(i) > 0 && inDays(i) <= 7) },
    { key: 'later', items: dated.filter((i) => inDays(i) > 7) },
    {
      key: 'undated',
      items: open.filter((i) => trackedDate(i) === null).sort(
        (a, b) => Number(isIdle(a, today)) - Number(isIdle(b, today)) || byQueue(a, b) || undatedRank(a, today) - undatedRank(b, today) || a.sort_order - b.sort_order,
      ),
    },
    { key: 'old', items: dated.filter((i) => inDays(i) < -OLD_AFTER_DAYS).reverse() },
    { key: 'done', items: doneLately(list, today) },
  ]
  return sections.filter((s) => s.items.length > 0)
}

/** A deadline this close (or already missed) goes to the top of the status view. */
export const SOON_DAYS = 7

/** The day a task got its status; the last change is the best guess where the base does not say. */
const statusSince = (i: TrackerItem) => i.status_since ?? i.updated_at

/** Nearest deadline first; without one — last, by priority. */
function byDeadline(a: TrackerItem, b: TrackerItem): number {
  const [x, y] = [trackedDate(a), trackedDate(b)]
  if (x !== null && y !== null) return byDate(a, b)
  if (x !== null || y !== null) return x !== null ? -1 : 1
  return priorityRank(a) - priorityRank(b) || a.sort_order - b.sort_order
}

/**
 * Rule 44, work by status: first every open task with a deadline within SOON_DAYS or missed, whatever its status;
 * then the rest by status. Everything goes by the queue set by hand (rule 49), then by the nearest deadline; only «Im Review» — by how long the task has been
 * there, longest first. Done of the last days closes the list. Empty sections drop out.
 */
export function workSections<T extends TrackerItem>(items: readonly T[], today: ISODate): Section<T>[] {
  const list = items.filter((i) => i.sphere === 'work' && isTracked(i))
  const open = list.filter((i) => isItemOpen(i))
  const isSoon = (i: T) => {
    const date = trackedDate(i)
    return date !== null && date <= addDaysISO(today, SOON_DAYS)
  }
  const rest = open.filter((i) => !isSoon(i))
  // a status outside the list (none, or an old import) counts as Offen — a task never drops out
  const statusOf = (i: T): OpenWorkStatus => OPEN_WORK_STATUSES.find((s) => s === i.status) ?? 'Offen'
  const sections: Section<T>[] = [
    { key: 'soon', items: open.filter(isSoon).sort(byDate) },
    ...OPEN_WORK_STATUSES.map((status) => ({
      key: status,
      items: rest
        .filter((i) => statusOf(i) === status)
        .sort(status === 'Im Review' ? (a, b) => Date.parse(statusSince(a)) - Date.parse(statusSince(b)) || byDeadline(a, b) : (a, b) => byQueue(a, b) || byDeadline(a, b)),
    })),
    { key: 'done', items: doneLately(list, today) },
  ]
  return sections.filter((s) => s.items.length > 0)
}

/** Rule 49: where the order is up to the user — without a date and by status; dates and the review queue order themselves. */
export function isQueueSection(key: SectionKey): boolean {
  return key === 'undated' || (key !== 'Im Review' && (OPEN_WORK_STATUSES as readonly string[]).includes(key))
}

/** A row moves only among rows of its own lane: idle ones stay at the end of «Без срока». */
export function queueLane(key: SectionKey, i: TrackerItem, today: ISODate): number {
  return key === 'undated' && isIdle(i, today) ? 1 : 0
}

/** «в ревью 5 дней» — only when the base records it; a guess is good enough for the order, not for a number. */
export function reviewChip(i: TrackerItem, today: ISODate): Chip | null {
  if (i.status !== 'Im Review' || !i.status_since) return null
  const days = daysBetween(todayBerlin(new Date(i.status_since)), today)
  return { kind: 'clock', text: days <= 0 ? 'в ревью с сегодня' : `в ревью ${days} ${plural(days, ['день', 'дня', 'дней'])}` }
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
