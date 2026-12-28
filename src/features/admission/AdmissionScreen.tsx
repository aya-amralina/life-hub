import { useState } from 'react'
import { Check, ChevronLeft, Circle, Pencil, Plus, X } from 'lucide-react'
import { Link } from 'react-router'
import { ScreenHeader } from '@/components/layout/ScreenHeader'
import { Button, IconButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, SkeletonCard } from '@/components/ui/Feedback'
import { GroupHeader } from '@/components/ui/GroupHeader'
import { formatWeekdayDate, todayBerlin, type ISODate } from '@/lib/dates'
import { formatTime, plural } from '@/lib/format'
import { admissionProgress, byCourse, formatPoints, type Progress } from '@/lib/rules/admission'
import { useAdmission, type Criterion, type Submission } from './api'
import { CriterionSheet } from './CriterionSheet'
import { SubmissionSheet } from './SubmissionSheet'

const names = (list: readonly Submission[]) => list.map((s) => s.title).join(', ')
const submissions = (n: number) => `${n} ${plural(n, ['сдачу', 'сдачи', 'сдач'])}`

/** «Допуск»: per course the criterion, what is handed in and missed, how many are still needed and may be missed (rule 48). */
export function AdmissionScreen() {
  const admission = useAdmission()
  const data = admission.data
  return (
    <>
      <ScreenHeader
        title="Допуск"
        left={
          <Link to="/" aria-label="Назад" className="mt-0.5 flex size-11 flex-none items-center justify-center rounded-xl border border-line2 text-ink active:bg-sub">
            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        }
      />
      {admission.isPending ? (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      ) : data === undefined ? (
        <EmptyState title="Не удалось загрузить">Проверь сеть — данные подтянутся сами.</EmptyState>
      ) : data === null || data.criteria.length === 0 ? (
        <EmptyState title="Критериев пока нет">Они появятся, когда файл с критериями будет выполнен в базе.</EmptyState>
      ) : (
        byCourse(data.criteria).map(({ course, criteria }) => (
          <section key={course} aria-label={course}>
            <Card className="gap-4">
              <div className="flex items-center gap-2">
                <span className="size-2 flex-none rounded-full bg-study" />
                <h2 lang="de" className="m-0 text-title font-semibold">
                  {course}
                </h2>
              </div>
              {criteria.map((c) => (
                <CriterionBlock key={c.id} criterion={c} submissions={data.submissions.filter((s) => s.criterion_id === c.id)} />
              ))}
            </Card>
          </section>
        ))
      )}
    </>
  )
}

function CriterionBlock({ criterion: c, submissions: list }: { criterion: Criterion; submissions: Submission[] }) {
  const today = todayBerlin()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState<Submission | 'new' | null>(null)
  const p = admissionProgress(c, list, today)
  const unit = c.kind === 'points' ? ' P' : ''
  const next = p.ahead.find((s) => s.due_date !== null)

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 lang="de" className="m-0 text-base font-semibold">
            {c.title}
          </h3>
          {c.rule && <p className="m-0 text-base">{c.rule}</p>}
        </div>
        <IconButton shape="square" label={`Критерий: ${c.course}, ${c.title}`} onClick={() => setEditing(true)}>
          <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
      </div>

      {c.kind !== 'none' && (
        <>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-big font-semibold">{p.earned === null ? '—' : formatPoints(p.earned)}</span>
            <span className="text-base text-ink2">{p.required === null ? `${unit.trim() ? 'P, ' : ''}порог не известен` : `из ${formatPoints(p.required)}${unit}`}</span>
          </div>
          {p.required !== null && p.earned !== null && (
            <div aria-hidden="true" className="h-2 overflow-hidden rounded-[4px] bg-sub">
              <div className="h-full rounded-[4px] bg-study" style={{ width: `${p.required === 0 ? 100 : Math.min(100, (p.earned / p.required) * 100)}%` }} />
            </div>
          )}
          <VerdictLine progress={p} unit={unit} />
          <dl className="m-0 flex flex-col gap-1 text-cap text-ink2">
            {next && <Line name="Ближайшая">{`${next.title} · ${when(next)}${next.optional ? ' · не в расчёте' : ''}`}</Line>}
            {p.unanswered.length > 0 && <Line name="Срок прошёл, отметь">{names(p.unanswered)}</Line>}
            {p.missed.length > 0 && <Line name="Пропущены">{names(p.missed)}</Line>}
            {p.ungraded.length > 0 && <Line name="Сданы, балла ещё нет">{names(p.ungraded)}</Line>}
            {p.done.length > p.ungraded.length && <Line name="Сданы">{names(p.done.filter((s) => !p.ungraded.includes(s)))}</Line>}
          </dl>
        </>
      )}
      {c.clarify && <p className="m-0 rounded-xl bg-sub px-3 py-2 text-cap text-ink2">Уточнить: {c.clarify}</p>}

      {c.kind !== 'none' && (
        <>
          <GroupHeader title="Все сдачи" count={list.length} open={open} onToggle={() => setOpen(!open)} />
          {open && (
            <div className="flex flex-col">
              {[...list].sort((a, b) => a.sort_order - b.sort_order).map((s) => (
                <SubmissionRow key={s.id} submission={s} today={today} onOpen={() => setPicked(s)} />
              ))}
              <Button variant="quiet" className="self-start" icon={<Plus size={20} strokeWidth={1.75} aria-hidden="true" />} onClick={() => setPicked('new')}>
                Добавить сдачу
              </Button>
            </div>
          )}
        </>
      )}
      {editing && <CriterionSheet criterion={c} onClose={() => setEditing(false)} />}
      {picked && (
        <SubmissionSheet
          criterion={c}
          submission={picked === 'new' ? null : picked}
          nextOrder={Math.max(0, ...list.map((s) => s.sort_order)) + 1}
          onClose={() => setPicked(null)}
        />
      )}
    </div>
  )
}

const when = (s: Submission) => (s.due_date ? `${formatWeekdayDate(s.due_date)}${s.due_time ? ` ${formatTime(s.due_time)}` : ''}` : 'без даты')

function Line({ name, children }: { name: string; children: string }) {
  return (
    <div>
      <dt className="inline">{name}: </dt>
      <dd lang="de" className="m-0 inline text-ink">
        {children}
      </dd>
    </div>
  )
}

/** The answer the page is for: how many are still needed and how many may be missed. */
function VerdictLine({ progress: p, unit }: { progress: Progress<Submission>; unit: string }) {
  const gap = unit && p.gap !== null && p.gap > 0 ? `Не хватает ${formatPoints(p.gap)}${unit}. ` : ''
  switch (p.verdict) {
    case 'none':
      return null
    case 'unknown':
      return <p className="m-0 text-base">{gap}Сколько можно пропустить, пока не посчитать.</p>
    case 'waiting':
      return <p className="m-0 text-base">{gap}Всё решит результат, которого ещё нет.</p>
    case 'impossible':
      return <p className="m-0 text-base font-semibold">{gap}Оставшихся сдач не хватит до порога.</p>
    case 'reached':
      return <p className="m-0 text-base font-semibold">Порог набран.{p.minMore ? ` Обязательно ещё сдать: ${p.minMore}.` : ''}</p>
    case 'possible':
      return (
        <div className="flex flex-col gap-1">
          <p className="m-0 text-base">
            {gap}
            <span className="font-semibold">Сдать ещё минимум {p.minMore}</span>, {p.canMiss === 0 ? <span className="font-semibold">пропускать нельзя</span> : <>можно пропустить <span className="font-semibold">{p.canMiss}</span></>}.
          </p>
          {p.average !== null && (
            <p className="m-0 text-cap text-ink2">
              В среднем {formatPoints(p.average)} P за каждую
              {p.averageAfterMissing !== null && `, а если пропустить ${submissions(p.canMiss!)}, то ${formatPoints(p.averageAfterMissing)} P`}.
            </p>
          )}
        </div>
      )
  }
}

function SubmissionRow({ submission: s, today, onOpen }: { submission: Submission; today: ISODate; onOpen: () => void }) {
  const late = s.status === 'open' && s.due_date !== null && s.due_date < today
  const state = s.status === 'done' ? 'сдано' : s.status === 'missed' ? 'пропущено' : late ? 'срок прошёл, отметь' : s.due_date ? when(s) : 'впереди'
  const score = s.in_sum ? 'в общей сумме' : s.status === 'done' && s.points !== null ? `${formatPoints(s.points)}${s.max_points !== null ? ` из ${formatPoints(s.max_points)}` : ''} P` : null
  const Icon = s.status === 'done' ? Check : s.status === 'missed' ? X : Circle
  return (
    <button type="button" onClick={onOpen} className="flex min-h-11 w-full items-center gap-2 border-b border-line py-2 text-left active:bg-sub">
      <Icon size={16} strokeWidth={2} className="flex-none text-ink2" aria-hidden="true" />
      <span lang="de" className="min-w-0 flex-1 text-base [overflow-wrap:anywhere]">
        {s.title}
      </span>
      <span className="flex-none text-right text-cap text-ink2 tabular-nums">{[state, score, s.mandatory && 'обязательно', s.optional && 'не в расчёте'].filter(Boolean).join(' · ')}</span>
    </button>
  )
}
