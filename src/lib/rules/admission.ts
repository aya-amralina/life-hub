import type { ISODate } from '../dates'

export type CriterionLike = {
  kind: string
  required: number | null
  required_percent: number | null
  total_points: number | null
  carried_points: number | null
  item_pass_percent: number | null
}

export type SubmissionLike = {
  status: string
  due_date: ISODate | null
  points: number | null
  max_points: number | null
  in_sum: boolean
  mandatory: boolean
  optional: boolean
  sort_order: number
}

/**
 * none — nothing is asked; unknown — the threshold, the points so far or the points of what is ahead are missing;
 * reached; possible — the submissions ahead are enough; waiting — only with a result that is not in yet; impossible.
 */
export type Verdict = 'none' | 'unknown' | 'reached' | 'possible' | 'waiting' | 'impossible'

export type Progress<S> = {
  verdict: Verdict
  /** points or number of passed submissions; null — not known */
  earned: number | null
  required: number | null
  /** still missing to the threshold */
  gap: number | null
  /** the least number of submissions still to hand in, each with full points */
  minMore: number | null
  /** how many of those ahead may be missed, the rest with full points */
  canMiss: number | null
  /** average points for each one ahead when all are handed in, and when `canMiss` of them are missed */
  average: number | null
  averageAfterMissing: number | null
  done: S[]
  missed: S[]
  /** still to hand in, voluntary ones too */
  ahead: S[]
  /** the deadline passed and nobody said whether it was handed in */
  unanswered: S[]
  /** handed in, the points are not known yet */
  ungraded: S[]
}

const round = (n: number) => Math.round(n * 100) / 100
const sum = (list: readonly number[]) => round(list.reduce((a, b) => a + b, 0))

function bySchedule(a: SubmissionLike, b: SubmissionLike): number {
  return (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.sort_order - b.sort_order
}

/** The threshold in points or submissions; a share is taken of all points of the course. */
function requiredOf(c: CriterionLike, submissions: readonly SubmissionLike[]): number | null {
  if (c.required !== null) return c.required
  if (c.required_percent === null) return null
  const regular = submissions.filter((s) => !s.optional)
  if (c.total_points === null && (regular.length === 0 || regular.some((s) => s.max_points === null))) return null
  return round(((c.total_points ?? sum(regular.map((s) => s.max_points!))) * c.required_percent) / 100)
}

/**
 * Rule 48: where a course stands. Only what is certain counts: a submission without its points, one whose deadline passed
 * without an answer and a voluntary one ahead never make the numbers look better.
 */
export function admissionProgress<S extends SubmissionLike>(c: CriterionLike, submissions: readonly S[], today: ISODate): Progress<S> {
  const list = [...submissions].sort((a, b) => a.sort_order - b.sort_order)
  const done = list.filter((s) => s.status === 'done')
  const open = list.filter((s) => s.status === 'open')
  const ahead = open.filter((s) => s.due_date === null || s.due_date >= today).sort(bySchedule)
  const unanswered = open.filter((s) => s.due_date !== null && s.due_date < today).sort(bySchedule)
  const byPoints = c.kind === 'points'
  const needsPoints = byPoints || c.item_pass_percent !== null
  const ungraded = needsPoints ? done.filter((s) => !s.in_sum && (s.points === null || (!byPoints && !s.max_points))) : []
  const base = { done, missed: list.filter((s) => s.status === 'missed'), ahead, unanswered, ungraded }
  const nothing = { gap: null, minMore: null, canMiss: null, average: null, averageAfterMissing: null }
  if (c.kind === 'none') return { ...base, ...nothing, verdict: 'none', earned: null, required: null }

  const passed = (s: S) => c.item_pass_percent === null || (s.points !== null && !!s.max_points && (s.points / s.max_points) * 100 >= c.item_pass_percent)
  const earned = byPoints
    ? c.carried_points === null
      ? null
      : sum([c.carried_points, ...done.filter((s) => !s.in_sum).map((s) => s.points ?? 0)])
    : done.filter(passed).length
  const required = requiredOf(c, list)
  if (earned === null || required === null) return { ...base, ...nothing, verdict: 'unknown', earned, required }

  const gap = Math.max(0, round(required - earned))
  const sure = ahead.filter((s) => !s.optional)
  const worth = (s: S) => (byPoints ? s.max_points : 1)
  if (gap > 0 && sure.some((s) => worth(s) === null)) return { ...base, ...nothing, verdict: 'unknown', earned, required, gap }

  const values = (part: readonly S[]) => part.map((s) => worth(s) ?? 0).sort((a, b) => b - a)
  const must = values(sure.filter((s) => s.mandatory))
  const free = values(sure.filter((s) => !s.mandatory))
  const all = sum([...must, ...free])
  if (all < gap) {
    const possible = sum([...ungraded, ...unanswered].map((s) => worth(s) ?? Infinity))
    return { ...base, ...nothing, verdict: all + possible >= gap ? 'waiting' : 'impossible', earned, required, gap }
  }
  // the most valuable first: the least to hand in; the most valuable missed: what may be missed whichever ones they are
  let more = 0
  while (sum([...must, ...free.slice(0, more)]) < gap) more++
  let miss = 0
  while (miss < free.length && sum([...must, ...free.slice(miss + 1)]) >= gap) miss++
  // rounded up to a tenth: the average shown is always enough
  const average = (n: number) => (byPoints && gap > 0 && n > 0 ? Math.ceil(round((gap / n) * 10)) / 10 : null)
  return {
    ...base,
    verdict: gap === 0 ? 'reached' : 'possible',
    earned,
    required,
    gap,
    minMore: must.length + more,
    canMiss: miss,
    average: average(sure.length),
    averageAfterMissing: miss > 0 ? average(sure.length - miss) : null,
  }
}

/** Criteria grouped by course, in their own order. */
export function byCourse<C extends { course: string; sort_order: number }>(criteria: readonly C[]): { course: string; criteria: C[] }[] {
  const courses = new Map<string, C[]>()
  for (const c of [...criteria].sort((a, b) => a.sort_order - b.sort_order)) courses.set(c.course, [...(courses.get(c.course) ?? []), c])
  return [...courses].map(([course, list]) => ({ course, criteria: list }))
}

/** «24,5» → 24.5; empty → null; undefined — not a number. */
export function parsePoints(input: string): number | null | undefined {
  const s = input.trim().replace(',', '.')
  if (s === '') return null
  return /^\d{1,5}(\.\d{1,2})?$/.test(s) ? Number(s) : undefined
}

/** 24.5 → «24,5» */
export const formatPoints = (n: number) => String(round(n)).replace('.', ',')
