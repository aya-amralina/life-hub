import { describe, expect, it } from 'vitest'
import { admissionProgress, byCourse, formatPoints, parsePoints, type CriterionLike, type SubmissionLike } from './admission'

const TODAY = '2027-01-05'
const points = (over: Partial<CriterionLike> = {}): CriterionLike => ({
  kind: 'points', required: null, required_percent: null, total_points: null, carried_points: 0, item_pass_percent: null, ...over,
})
const count = (over: Partial<CriterionLike> = {}) => points({ kind: 'count', ...over })
let n = 0
const s = (over: Partial<SubmissionLike> = {}): SubmissionLike => ({
  status: 'open', due_date: null, points: null, max_points: 10, in_sum: false, mandatory: false, optional: false, sort_order: n++, ...over,
})
const done = (p: number | null, over: Partial<SubmissionLike> = {}) => s({ status: 'done', points: p, ...over })
const times = (k: number, make: () => SubmissionLike) => Array.from({ length: k }, make)

describe('rule 48: admission', () => {
  it('a share of all points: still needed, may be missed, average', () => {
    // 10 submissions of 10 P, 50 % = 50 P; 35 P so far, one missed, 5 ahead
    const p = admissionProgress(points({ required_percent: 50 }), [...times(3, () => done(9)), done(8), s({ status: 'missed' }), ...times(5, () => s())], TODAY)
    expect(p).toMatchObject({ verdict: 'possible', required: 50, earned: 35, gap: 15, minMore: 2, canMiss: 3, average: 3, averageAfterMissing: 7.5 })
    expect([p.done.length, p.missed.length, p.ahead.length]).toEqual([4, 1, 5])
  })

  it('a sum known without its parts counts once', () => {
    const list = [done(null, { in_sum: true }), done(4), ...times(4, () => s())]
    expect(admissionProgress(points({ required: 60, carried_points: 30.5 }), list, TODAY)).toMatchObject({ earned: 34.5, gap: 25.5, minMore: 3, canMiss: 1, average: 6.4, averageAfterMissing: 8.5, ungraded: [] })
    expect(admissionProgress(points({ required: 60, carried_points: null }), list, TODAY)).toMatchObject({ verdict: 'unknown', earned: null, canMiss: null })
  })

  it('exactly enough: nothing may be missed; one more missed — out of reach', () => {
    const c = points({ required: 30 })
    expect(admissionProgress(c, times(3, () => s()), TODAY)).toMatchObject({ verdict: 'possible', minMore: 3, canMiss: 0, averageAfterMissing: null })
    expect(admissionProgress(c, times(2, () => s()), TODAY)).toMatchObject({ verdict: 'impossible', gap: 30, minMore: null })
  })

  it('reached: the rest may be missed, but not the mandatory one', () => {
    const list = [done(20, { max_points: 20 }), s({ mandatory: true }), s(), s({ max_points: null })]
    expect(admissionProgress(points({ required: 20 }), list, TODAY)).toMatchObject({ verdict: 'reached', gap: 0, minMore: 1, canMiss: 2, average: null })
  })

  it('may be missed whichever ones they are: the most valuable count as missed', () => {
    const list = [s({ max_points: 20 }), s({ max_points: 5 }), s({ max_points: 5 })]
    expect(admissionProgress(points({ required: 15 }), list, TODAY)).toMatchObject({ minMore: 1, canMiss: 0 })
  })

  it('without points, without an answer and voluntary ones never improve the numbers', () => {
    const list = [done(null), s({ due_date: '2027-01-04' }), s({ optional: true }), s({ due_date: TODAY })]
    const p = admissionProgress(points({ required: 20 }), list, TODAY)
    expect(p).toMatchObject({ verdict: 'waiting', earned: 0, gap: 20 })
    expect([p.ungraded.length, p.unanswered.length, p.ahead.length]).toEqual([1, 1, 2])
    // done, a voluntary one counts as any other, but not into the total
    expect(admissionProgress(points({ required_percent: 50 }), [done(5, { optional: true }), s()], TODAY)).toMatchObject({ required: 5, earned: 5, verdict: 'reached' })
  })

  it('unknown threshold or points ahead: says so instead of guessing', () => {
    expect(admissionProgress(points(), [done(15), s()], TODAY)).toMatchObject({ verdict: 'unknown', earned: 15, required: null })
    expect(admissionProgress(points({ required: 50 }), [done(15), s({ max_points: null })], TODAY)).toMatchObject({ verdict: 'unknown', gap: 35, canMiss: null })
    expect(admissionProgress(points({ kind: 'none' }), [], TODAY).verdict).toBe('none')
  })

  it('one of two tests with at least 50 %', () => {
    const c = count({ required: 1, item_pass_percent: 50 })
    expect(admissionProgress(c, [s(), s()], TODAY)).toMatchObject({ verdict: 'possible', earned: 0, minMore: 1, canMiss: 1, average: null })
    expect(admissionProgress(c, [done(4.9), s()], TODAY)).toMatchObject({ verdict: 'possible', earned: 0, canMiss: 0 })
    expect(admissionProgress(c, [done(5), s()], TODAY)).toMatchObject({ verdict: 'reached', earned: 1 })
    expect(admissionProgress(c, [done(null), s({ status: 'missed' })], TODAY)).toMatchObject({ verdict: 'waiting' })
    expect(admissionProgress(c, [done(4), s({ optional: true })], TODAY)).toMatchObject({ verdict: 'impossible' })
  })

  it('a number of submissions handed in', () => {
    expect(admissionProgress(count({ required: 3 }), [done(null), done(null), s({ status: 'missed' }), s(), s()], TODAY)).toMatchObject({ earned: 2, minMore: 1, canMiss: 1, ungraded: [] })
  })

  it('groups by course in order; reads and writes points with a comma', () => {
    const c = (course: string, sort_order: number) => ({ course, sort_order })
    expect(byCourse([c('B', 3), c('A', 2), c('B', 1)])).toEqual([{ course: 'B', criteria: [c('B', 1), c('B', 3)] }, { course: 'A', criteria: [c('A', 2)] }])
    expect(['7,5', ' 10 ', '', 'x', '-1', '1,234'].map(parsePoints)).toEqual([7.5, 10, null, undefined, undefined, undefined])
    expect([24.5, 10, 6.125].map(formatPoints)).toEqual(['24,5', '10', '6,13'])
  })
})
