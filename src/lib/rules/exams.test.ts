import { describe, expect, it } from 'vitest'
import { answerExam, examQuestions, undoAnswer, waitingBackup, withoutSatExams } from './exams'
import type { TrackerItem } from './tracker'

const item = (p: Partial<TrackerItem>): TrackerItem => ({
  id: 'x', sphere: 'study', title: 'X', type: 'Экзамен', area: null, priority: null, status: 'открыто', source_id: null, data_status: null, is_fixed: null,
  done_at: null, due_date: null, ready_by: null, due_time: null, starts_on: null, happens_on: null, happens_time: null, sort_order: 0, updated_at: '2026-12-20T10:00:00Z', ...p,
})
const exam = (p: Partial<TrackerItem> = {}) => item({ id: 'first', due_date: '2027-02-15', ...p })
const backup = (p: Partial<TrackerItem> = {}) => item({ id: 'second', due_date: '2027-03-25', backup_for: 'first', is_fixed: false, ...p })
const NOW = '2027-02-17T10:00:00Z'
const asked = (e: TrackerItem, b: TrackerItem, today: string) => examQuestions([e, b], today).length === 1
const apply = (rows: TrackerItem[], changes: { id: string; patch: object }[]) => rows.map((r) => ({ ...r, ...changes.find((c) => c.id === r.id)?.patch }) as TrackerItem)

describe('rule 46: first and second exam date', () => {
  it('asks from the second day after the exam while the second date is ahead', () => {
    expect(asked(exam(), backup(), '2027-02-16')).toBe(false)
    expect(asked(exam(), backup(), '2027-02-17')).toBe(true)
    expect(asked(exam(), backup(), '2027-03-25')).toBe(true)
    expect(asked(exam(), backup(), '2027-03-26')).toBe(false)
  })
  it('asks about a ticked exam too, not about a cancelled or answered one, nor without a waiting second date', () => {
    expect(asked(exam({ status: 'готово', done_at: NOW }), backup(), '2027-02-20')).toBe(true)
    expect(asked(exam({ status: 'снято' }), backup(), '2027-02-20')).toBe(false)
    expect(asked(exam({ passed: true }), backup(), '2027-02-20')).toBe(false)
    expect(asked(exam(), backup({ is_fixed: true }), '2027-02-20')).toBe(false)
    expect(examQuestions([exam()], '2027-02-20')).toEqual([])
  })
  it('passed drops the second date, failed shows it, «Вернуть» restores both', () => {
    const rows = [exam(), backup()]
    const q = examQuestions(rows, '2027-02-17')[0]!
    const passed = apply(rows, answerExam(q, 'passed', '2027-02-17', NOW))
    expect(passed).toMatchObject([{ passed: true, status: 'готово', done_at: NOW }, { status: 'снято', is_fixed: false }])
    const failed = apply(rows, answerExam(q, 'failed', '2027-02-17', NOW))
    expect(failed).toMatchObject([{ passed: false }, { status: 'открыто', is_fixed: true }])
    for (const after of [passed, failed]) {
      expect(examQuestions(after, '2027-02-18')).toEqual([])
      expect(examQuestions(apply(after, undoAnswer(q)), '2027-02-17')).toHaveLength(1)
    }
    expect(withoutSatExams(failed, '2027-02-18').map((i) => i.id)).toEqual(['second'])
  })
  it('«Пока не знаю» asks again in three days, daily right before the second date', () => {
    const rows = [exam(), backup()]
    const later = apply(rows, answerExam(examQuestions(rows, '2027-02-17')[0]!, 'unknown', '2027-02-17', NOW))
    expect(examQuestions(later, '2027-02-19')).toEqual([])
    expect(examQuestions(later, '2027-02-20')).toHaveLength(1)
    expect(answerExam({ exam: rows[0]!, backup: rows[1]! }, 'unknown', '2027-03-23', NOW)[0]!.patch).toEqual({ result_ask_on: '2027-03-24' })
  })
  it('an exam waiting for its result leaves the list, before the exam it stays', () => {
    const rows = [exam(), backup()]
    expect(withoutSatExams(rows, '2027-02-15')).toHaveLength(2)
    expect(withoutSatExams(rows, '2027-02-16').map((i) => i.id)).toEqual(['second'])
    expect(waitingBackup(rows, 'first')?.id).toBe('second')
  })
})
