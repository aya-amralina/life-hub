import { describe, expect, it } from 'vitest'
import { hiddenStudy, isQueueSection, isTracked, isTrackedStudy, queueLane, reviewChip, studyDeadlines, trackerChip, trackerSections, workSections, type TrackerItem } from './tracker'

const TODAY = '2026-12-25'
let n = 0
const item = (p: Partial<TrackerItem>): TrackerItem => ({
  id: `i${++n}`, sphere: 'work', title: 'X', type: null, area: null, priority: null, status: null, source_id: null, data_status: null,
  is_fixed: null, done_at: null, due_date: null, ready_by: null, due_time: null, starts_on: null, happens_on: null, happens_time: null, sort_order: 0, updated_at: '2026-12-20T10:00:00Z', ...p,
})
const study = (p: Partial<TrackerItem>) => item({ sphere: 'study', source_id: 'study:x', status: 'открыто', ...p })
const keys = (items: TrackerItem[], filter: 'all' | 'work' | 'study' = 'all') => trackerSections(items, filter, TODAY).map((s) => [s.key, s.items.map((i) => i.title)])

describe('rule 42: real study deadlines', () => {
  it('daily topics are out even with a date', () => {
    for (const type of ['Лекция', 'Сверка', 'Подготовка', 'Туториум', 'Задача']) expect(isTrackedStudy(study({ type, due_date: TODAY }))).toBe(false)
  })
  it('HA and Орга need a date; tests, exams and Hausarbeiten do not', () => {
    expect(isTrackedStudy(study({ type: 'HA', due_date: TODAY }))).toBe(true)
    expect(isTrackedStudy(study({ type: 'HA' }))).toBe(false)
    for (const type of ['Тест', 'Экзамен', 'Hausarbeit']) expect(isTrackedStudy(study({ type }))).toBe(true)
  })
  it('an official date makes a Задача a deadline; rows of the deadline sheet always count', () => {
    expect(isTrackedStudy(study({ type: 'Задача', due_date: TODAY, data_status: 'confirmed' }))).toBe(true)
    expect(isTrackedStudy(study({ type: 'Лекция', due_date: TODAY, source_id: 'study:dl:1' }))).toBe(true)
  })
  it('an untyped item counts with a date only', () => {
    expect(isTrackedStudy(study({ due_date: TODAY }))).toBe(true)
    expect(isTrackedStudy(study({}))).toBe(false)
  })
  it('the choice on the card wins both ways', () => {
    expect(isTrackedStudy(study({ type: 'Лекция', is_fixed: true }))).toBe(true)
    expect(isTrackedStudy(study({ type: 'HA', due_date: TODAY, is_fixed: false }))).toBe(false)
  })
})

describe('what the app shows', () => {
  it('every work task, no Erfolge, nothing from other spheres', () => {
    expect(isTracked(item({}))).toBe(true)
    expect(isTracked(item({ type: 'Erfolg' }))).toBe(false)
    for (const sphere of ['money', 'body', 'personal']) expect(isTracked(item({ sphere, due_date: TODAY }))).toBe(false)
  })
  it('hidden study: open ones only, dated first', () => {
    const rows = [study({ title: 'a', type: 'Лекция' }), study({ title: 'b', type: 'Лекция', due_date: TODAY }), study({ title: 'c', type: 'Лекция', status: 'готово' }), study({ title: 'd', type: 'Тест' })]
    expect(hiddenStudy(rows).map((i) => i.title)).toEqual(['b', 'a'])
  })
})

describe('rule 43: sections', () => {
  it('splits by distance to the date, borders included', () => {
    expect(
      keys([
        item({ title: 'later', due_date: '2027-01-02' }),
        item({ title: 'week-end', due_date: '2027-01-01' }),
        item({ title: 'tomorrow', due_date: '2026-12-26' }),
        item({ title: 'today', due_date: TODAY }),
        item({ title: 'late', due_date: '2026-12-11' }),
        item({ title: 'old', due_date: '2026-12-10' }),
        item({ title: 'none' }),
      ]),
    ).toEqual([['late', ['late']], ['today', ['today']], ['week', ['tomorrow', 'week-end']], ['later', ['later']], ['undated', ['none']], ['old', ['old']]])
  })
  it('one day: by time, then by priority; the filter keeps one area', () => {
    const rows = [
      item({ title: 'any', due_date: TODAY }),
      item({ title: 'high', due_date: TODAY, priority: 'Hoch' }),
      item({ title: 'noon', due_date: TODAY, due_time: '12:00:00' }),
      study({ title: 'exam', type: 'Экзамен', happens_on: TODAY, happens_time: '10:00:00' }),
    ]
    expect(keys(rows)).toEqual([['today', ['exam', 'noon', 'high', 'any']]])
    expect(keys(rows, 'study')).toEqual([['today', ['exam']]])
  })
  it('without a date: in progress first, then priority, stalled last', () => {
    expect(
      keys([item({ title: 'stalled', status: 'Blockiert', priority: 'Hoch' }), item({ title: 'low', status: 'Offen', priority: 'Niedrig' }), item({ title: 'high', status: 'Offen', priority: 'Hoch' }), item({ title: 'wip', status: 'In Arbeit' })]),
    ).toEqual([['undated', ['wip', 'high', 'low', 'stalled']]])
  })
  it('done of the last 7 days; cancelled ones never', () => {
    expect(
      keys([
        item({ title: 'fresh', status: 'Erledigt', done_at: '2026-12-19T12:00:00Z', due_date: '2026-12-01' }),
        item({ title: 'past', status: 'Erledigt', done_at: '2026-12-18T12:00:00Z' }),
        item({ title: 'dropped', status: 'Verworfen', due_date: TODAY }),
      ]),
    ).toEqual([['done', ['fresh']]])
  })
})

describe('rule 45: one deadline instead of its steps', () => {
  const step = (title: string, p: Partial<TrackerItem> = {}) => study({ title, type: 'Задача', area: 'BSPrak', due_date: '2027-01-07', data_status: 'confirmed', sort_order: ++n, ...p })
  const done = { status: 'готово', done_at: '2026-12-24T12:00:00Z' }
  it('one short row, the steps go to the hidden list', () => {
    const rows = [step('A4 Interface — старт Fr 11.12: прочитать'), step('A4: Handler schreiben'), step('A4: финальный тест + submission'), step('Fragen sammeln')]
    expect(keys(rows)).toEqual([['later', ['BSPrak A4 Abgabe']]])
    expect(studyDeadlines(rows)[0]!.item).toBe(rows[2])
    expect(hiddenStudy(rows).map((i) => i.title)).toEqual(['A4 Interface — старт Fr 11.12: прочитать', 'A4: Handler schreiben', 'Fragen sammeln'])
  })
  it('steps on other days and of other types belong to the same assignment', () => {
    const glet = { area: 'GLET', type: 'HA' }
    const rows = [
      step('Подготовить формулы', { ...glet, due_date: '2027-01-04' }), step('HA 3: решить задачи', { ...glet, due_date: '2027-01-06' }),
      step('Hausaufgabe 3 abgeben', { ...glet, due_date: '2027-01-08' }), step('Kontrolle', { area: 'GLET', due_date: '2027-01-08' }),
    ]
    expect(studyDeadlines(rows)).toMatchObject([{ item: { id: rows[2]!.id }, title: 'GLET HA 3 Abgabe', steps: [{}, {}, {}] }])
  })
  it('without numbers: preparation goes to the next deadline of the subject, not further than two weeks', () => {
    const ha = { area: 'GLET', type: 'HA' }
    expect(keys([step('Решить задачи', { ...ha, due_date: '2027-01-06' }), step('Hausaufgabe', { ...ha, due_date: '2027-01-08' })])).toEqual([['later', ['GLET HA Abgabe']]])
    expect(studyDeadlines([step('Решить задачи', { ...ha, due_date: '2027-01-06' }), step('Hausaufgabe', { ...ha, due_date: '2027-02-08' })])).toHaveLength(2)
  })
  it('without a submission step the last open one stands', () => {
    const [read, code] = [step('A5: прочитать'), step('A5: Scheduler', done)]
    expect(studyDeadlines([read, code])).toEqual([{ item: read, title: 'BSPrak A5 Abgabe', steps: [code] }])
  })
  it('a Hausarbeit without a number: rows of one day are one paper, a numbered HA of that day stays apart', () => {
    const paper = { type: 'Hausarbeit', area: 'GLET', due_date: '2027-01-08' }
    const rows = [
      study({ ...paper, title: 'Hausarbeit (единственная HA, bis 15 P) — Ausgabe Fr 27.11: прочитать, поделить части в группе' }),
      study({ ...paper, title: 'Hausarbeit — финал, сверка с группой (готово к Sa 02.01)' }),
      study({ ...paper, title: 'Hausarbeit: одна PDF (иначе = nicht abgegeben) → загрузка' }),
      study({ ...paper, type: 'HA', title: 'HA 3' }),
      study({ ...paper, title: 'Hausarbeit 2', due_date: '2027-02-20' }),
    ]
    expect(studyDeadlines(rows).map((d) => [d.title, d.steps.length])).toEqual([['GLET Hausarbeit Abgabe', 2], ['HA 3', 0], ['Hausarbeit 2', 0]])
  })
  it('a cancelled submission does not hide open steps', () => {
    const rows = [step('A6: lesen'), step('A6: Abgabe', { status: 'снято' })]
    expect(studyDeadlines(rows)[0]!.item).toBe(rows[0])
  })
  it('other subjects and assignments, labs, tests and items chosen by hand stay apart', () => {
    const rows = [
      step('A4: Abgabe'), step('A5: Abgabe'), step('A4: Checkpoint'), step('Lab 2', { area: 'GLET' }), step('HA 3 abgeben', { area: 'GLET', type: 'HA' }),
      step('A4 Test', { type: 'Тест' }), step('A4: wichtig', { is_fixed: true }),
      step('Online-HA 9 (Kap 17–18)', { type: 'HA', area: 'Analysis II' }), step('Online-HA 10 (Kap 19–20)', { type: 'HA', area: 'Analysis II' }),
    ]
    expect(studyDeadlines(rows).every((d) => d.steps.length === 0)).toBe(true)
    expect(keys(rows)).toEqual([['later', ['BSPrak A4 Abgabe', 'BSPrak A5 Abgabe', 'A4: Checkpoint', 'Lab 2', 'HA 3 abgeben', 'A4 Test', 'A4: wichtig', 'Online-HA 9 (Kap 17–18)', 'Online-HA 10 (Kap 19–20)']]])
  })
})

describe('date chip', () => {
  it('red after the deadline, amber from 3 days before, calm otherwise', () => {
    expect(trackerChip(item({ due_date: '2026-12-22' }), TODAY)).toEqual({ kind: 'late', text: 'Вт 22.12 · 3 дня назад' })
    expect(trackerChip(item({ due_date: TODAY, due_time: '23:59:00' }), TODAY)).toEqual({ kind: 'hot', text: 'Сегодня 23:59' })
    expect(trackerChip(item({ due_date: '2026-12-28' }), TODAY)?.kind).toBe('hot')
    expect(trackerChip(item({ due_date: '2026-12-29' }), TODAY)).toEqual({ kind: 'flag', text: 'Вт 29.12 · через 4 дня' })
  })
  it('a passed event is not a missed deadline; no date — no chip, a later start is shown', () => {
    expect(trackerChip(item({ happens_on: '2026-12-24' }), TODAY)?.kind).toBe('clock')
    expect(trackerChip(item({}), TODAY)).toBeNull()
    expect(trackerChip(item({ starts_on: '2027-01-04' }), TODAY)).toEqual({ kind: 'from', text: 'с Пн 4.01' })
  })
})

describe('rule 44: work by status', () => {
  const by = (items: TrackerItem[]) => workSections(items, TODAY).map((s) => [s.key, s.items.map((i) => i.title)])
  it('near and missed deadlines first whatever the status, then the statuses in order', () => {
    expect(
      by([
        item({ title: 'parked', status: 'Geparkt' }),
        item({ title: 'blocked', status: 'Blockiert' }),
        item({ title: 'waiting', status: 'Wartet auf Antwort' }),
        item({ title: 'open', status: 'Offen' }),
        item({ title: 'no status' , sort_order: 1 }),
        item({ title: 'review', status: 'Im Review' }),
        item({ title: 'wip', status: 'In Arbeit', due_date: '2027-01-02' }),
        item({ title: 'soon', status: 'Im Review', due_date: '2027-01-01' }),
        item({ title: 'missed', status: 'Offen', due_date: '2026-11-01' }),
        item({ title: 'dropped', status: 'Verworfen', due_date: TODAY }),
        item({ title: 'done', status: 'Erledigt', done_at: '2026-12-24T12:00:00Z' }),
        study({ title: 'study', type: 'HA', due_date: TODAY }),
      ]),
    ).toEqual([
      ['soon', ['missed', 'soon']], ['In Arbeit', ['wip']], ['Im Review', ['review']], ['Offen', ['open', 'no status']],
      ['Wartet auf Antwort', ['waiting']], ['Blockiert', ['blocked']], ['Geparkt', ['parked']], ['done', ['done']],
    ])
  })
  it('inside a status: nearest deadline first, without one last by priority', () => {
    expect(
      by([
        item({ title: 'low', status: 'Offen', priority: 'Niedrig' }), item({ title: 'high', status: 'Offen', priority: 'Hoch' }),
        item({ title: 'feb', status: 'Offen', due_date: '2027-02-01' }), item({ title: 'jan', status: 'Offen', due_date: '2027-01-10' }),
      ]),
    ).toEqual([['Offen', ['jan', 'feb', 'high', 'low']]])
  })
  it('in review: the longest there first, deadline aside; the last change stands in for a missing date', () => {
    const r = (title: string, p: Partial<TrackerItem>) => item({ title, status: 'Im Review', ...p })
    expect(
      by([
        r('new', { status_since: '2026-12-24T10:00:00+00:00', due_date: '2027-01-05' }),
        r('guess', { updated_at: '2026-12-15T10:00:00Z' }),
        r('oldest', { status_since: '2026-12-10T10:00:00+00:00', updated_at: '2026-12-25T00:00:00Z' }),
      ]),
    ).toEqual([['Im Review', ['oldest', 'guess', 'new']]])
  })
  it('the review chip counts days only from a recorded date', () => {
    expect(reviewChip(item({ status: 'Im Review', status_since: '2026-12-20T10:00:00Z' }), TODAY)?.text).toBe('в ревью 5 дней')
    expect(reviewChip(item({ status: 'Im Review', status_since: `${TODAY}T06:00:00Z` }), TODAY)?.text).toBe('в ревью с сегодня')
    expect(reviewChip(item({ status: 'Im Review' }), TODAY)).toBeNull()
    expect(reviewChip(item({ status: 'Offen', status_since: '2026-12-20T10:00:00Z' }), TODAY)).toBeNull()
  })
})

describe('rule 49: the order by hand in the sections', () => {
  const placed = (title: string, sort_order: number, p: Partial<TrackerItem> = {}) => item({ title, sort_order, status: 'Offen', ...p })
  it('by status: placed first, then the automatic order; the review queue and near deadlines ignore it', () => {
    const rows = [
      placed('due', 0, { due_date: '2027-02-01' }), placed('high', 0, { priority: 'Hoch' }), placed('second', -10), placed('first', -20),
      placed('r-new', -5, { status: 'Im Review', status_since: '2026-12-24T10:00:00Z' }), placed('r-old', 0, { status: 'Im Review', status_since: '2026-12-10T10:00:00Z' }),
      placed('tomorrow', -30, { due_date: '2026-12-26' }), placed('today', 0, { due_date: TODAY }),
    ]
    expect(workSections(rows, TODAY).map((s) => s.items.map((i) => i.title))).toEqual([['today', 'tomorrow'], ['r-old', 'r-new'], ['first', 'second', 'due', 'high']])
  })
  it('without a date: idle tasks stay last even when placed, and only among themselves', () => {
    const rows = [placed('parked', -30, { status: 'Geparkt' }), placed('waiting', 0, { status: 'Wartet auf Antwort' }), placed('wip', 0, { status: 'In Arbeit' }), placed('mine', -10)]
    const [s] = trackerSections(rows, 'all', TODAY)
    expect(s!.items.map((i) => i.title)).toEqual(['mine', 'wip', 'parked', 'waiting'])
    expect(s!.items.map((i) => queueLane('undated', i, TODAY))).toEqual([0, 0, 1, 1])
  })
  it('only sections without their own order can be rearranged', () => {
    expect((['undated', 'Offen', 'Geparkt'] as const).every(isQueueSection)).toBe(true)
    expect((['soon', 'late', 'today', 'week', 'later', 'Im Review', 'done'] as const).some(isQueueSection)).toBe(false)
  })
})
