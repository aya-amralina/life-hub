import type { TablesUpdate } from '../db/types.js'
import { addDaysISO, type ISODate } from '../dates.js'
import { isItemCancelled, isItemOpen } from './items.js'
import { trackedDate, type TrackerItem } from './tracker.js'

/** «Через пару дней после экзамена». */
export const ASK_AFTER_DAYS = 2
export const ASK_AGAIN_DAYS = 3

export type ExamQuestion<T> = { exam: T; backup: T }

/** The second date that waits for the result of this exam. */
export function waitingBackup<T extends TrackerItem>(items: readonly T[], examId: string): T | null {
  return items.find((i) => i.backup_for === examId && isItemOpen(i) && i.is_fixed === false) ?? null
}

/** Exams that took place, have a second date still ahead and no result yet. */
function withoutResult<T extends TrackerItem>(items: readonly T[], today: ISODate): ExamQuestion<T>[] {
  const byId = new Map(items.map((i) => [i.id, i]))
  return items.flatMap((backup) => {
    const exam = backup.backup_for ? byId.get(backup.backup_for) : undefined
    if (!exam || waitingBackup(items, exam.id) !== backup || isItemCancelled(exam) || (exam.passed ?? null) !== null) return []
    const [first, second] = [trackedDate(exam), trackedDate(backup)]
    return first !== null && second !== null && first < today && second >= today ? [{ exam, backup }] : []
  })
}

/** Rule 46: «Сдала?» — two days after the exam, again three days after «Пока не знаю», as long as the second date is ahead. */
export function examQuestions<T extends TrackerItem>(items: readonly T[], today: ISODate): ExamQuestion<T>[] {
  return withoutResult(items, today)
    .filter(({ exam }) => trackedDate(exam)! <= addDaysISO(today, -ASK_AFTER_DAYS) && (exam.result_ask_on ?? today) <= today)
    .sort((a, b) => trackedDate(a.backup)!.localeCompare(trackedDate(b.backup)!))
}

/** An exam waiting for its result is not a missed deadline, a failed one is not «сделано»: neither belongs in the list. */
export function withoutSatExams<T extends TrackerItem>(items: readonly T[], today: ISODate): T[] {
  const waiting = new Set(withoutResult(items, today).map((q) => q.exam.id))
  return items.filter((i) => !waiting.has(i.id) && i.passed !== false)
}

export type ExamAnswer = 'passed' | 'failed' | 'unknown'
type Change = { id: string; patch: TablesUpdate<'items'> }

/** Passed — the second date is dropped; failed — it appears in the deadlines; not known — ask later. */
export function answerExam({ exam, backup }: ExamQuestion<TrackerItem>, answer: ExamAnswer, today: ISODate, now: string): Change[] {
  if (answer === 'unknown') {
    const later = addDaysISO(today, ASK_AGAIN_DAYS)
    return [{ id: exam.id, patch: { result_ask_on: later < trackedDate(backup)! ? later : addDaysISO(today, 1) } }]
  }
  return [
    { id: exam.id, patch: { passed: answer === 'passed', status: 'готово', done_at: exam.done_at ?? now } },
    { id: backup.id, patch: answer === 'passed' ? { status: 'снято' } : { is_fixed: true } },
  ]
}

/** «Вернуть» after an answer. */
export function undoAnswer({ exam, backup }: ExamQuestion<TrackerItem>): Change[] {
  return [
    { id: exam.id, patch: { passed: null, status: exam.status, done_at: exam.done_at, result_ask_on: exam.result_ask_on ?? null } },
    { id: backup.id, patch: { status: backup.status, is_fixed: backup.is_fixed } },
  ]
}
