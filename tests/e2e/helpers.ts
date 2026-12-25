import { addDaysISO, todayBerlin } from '../../src/lib/dates'

/** Berlin calendar date with an offset in days, as the app computes «сегодня». */
export const berlinDate = (offsetDays = 0) => addDaysISO(todayBerlin(), offsetDays)

/** Rows of every kind the list has to sort out: real deadlines, work without a date, and what must stay hidden. */
export const SAMPLE = () => [
  { sphere: 'work', title: 'Release Notes abgeben', area: 'Kundendashboard', status: 'In Arbeit', type: 'Aufgabe', priority: 'Hoch', due_date: berlinDate(0), due_time: '17:00:00' },
  { sphere: 'work', title: 'Login-Fehler beheben', area: 'H2-Registrierung', status: 'Offen', type: 'Bug', due_date: berlinDate(-2) },
  { sphere: 'work', title: 'Feedback von Max einholen', area: 'LIS Front', status: 'Wartet auf Antwort', type: 'Follow-up' },
  { sphere: 'work', title: 'Startseite überarbeiten', area: 'Website & Marketing', status: 'Offen', type: 'Aufgabe', priority: 'Mittel' },
  { sphere: 'study', title: 'Übungsblatt 9 abgeben', area: 'Analysis II', type: 'HA', status: 'открыто', due_date: berlinDate(3), due_time: '23:59:00' },
  { sphere: 'study', title: 'Klausur Grundlagen der Elektrotechnik', area: 'GLET', type: 'Экзамен', status: 'открыто', due_date: berlinDate(40) },
  { sphere: 'study', title: 'Vorlesung 11 ansehen', area: 'GLET', type: 'Лекция', status: 'открыто', due_date: berlinDate(1) },
  { sphere: 'study', title: 'Kapitel 4 wiederholen', area: 'Analysis II', type: 'Подготовка', status: 'открыто' },
  { sphere: 'money', title: 'Miete prüfen', due_date: berlinDate(0) },
  { sphere: 'body', title: 'Zahnarzt', status: 'Не начато', due_date: berlinDate(1) },
  { sphere: 'personal', title: 'Paket abholen', due_date: berlinDate(0) },
]
