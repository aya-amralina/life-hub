import { describe, expect, it } from 'vitest'
import { readyBy } from '@/lib/rules/study'
import { newItem, newStudyDeadline, newWorkTask } from './newItem'

describe('newItem defaults per sphere', () => {
  it('work → Offen / Aufgabe', () => {
    expect(newItem('work', 'X', null)).toMatchObject({ sphere: 'work', status: 'Offen', type: 'Aufgabe', due_date: null })
  })
  it('study → «готово к» by rule 6', () => {
    expect(newItem('study', 'HA', '2026-10-28')).toMatchObject({ status: 'открыто', ready_by: '2026-10-24' })
    expect(newItem('study', 'HA', null).ready_by).toBeNull()
  })
  it('body → Не начато; personal plain', () => {
    expect(newItem('body', 'X', null).status).toBe('Не начато')
    expect(newItem('personal', 'X', '2026-11-10')).toEqual({ sphere: 'personal', title: 'X', due_date: '2026-11-10' })
  })
})

describe('sphere forms of «+»', () => {
  it('work task: Typ defaults to Aufgabe, empty texts are null', () => {
    expect(newWorkTask({ title: ' Login fixen ', area: 'LIS Front', priority: 'Hoch', due: '2026-11-20', nextStep: ' ', waitingOn: 'Max' })).toEqual({
      sphere: 'work',
      title: 'Login fixen',
      due_date: '2026-11-20',
      status: 'Offen',
      type: 'Aufgabe',
      area: 'LIS Front',
      priority: 'Hoch',
      next_step: null,
      waiting_on: 'Max',
    })
    expect(newWorkTask({ title: 'Bug', type: 'Bug' }).type).toBe('Bug')
  })
  it('study deadline: stays in the list with or without a date, «готово к» from the deadline', () => {
    expect(newStudyDeadline({ title: ' HA 3 ', area: 'Mathe', type: 'HA', due: '2026-11-25' })).toMatchObject({
      sphere: 'study',
      title: 'HA 3',
      status: 'открыто',
      is_fixed: true,
      ready_by: readyBy('2026-11-25'),
    })
    expect(newStudyDeadline({ title: 'Anmeldung' })).toMatchObject({ is_fixed: true, due_date: null, area: null })
  })
})
