import { useToast } from '@/app/toastContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useUpdateItem, type Item } from '@/features/items/api'
import { formatWeekdayDate, type ISODate } from '@/lib/dates'
import { answerExam, undoAnswer, type ExamAnswer, type ExamQuestion as Question } from '@/lib/rules/exams'
import { trackedDate } from '@/lib/rules/tracker'

const REPLY: Record<ExamAnswer, string> = { passed: 'Поздравляю! Запасной термин убран', failed: 'Запасной термин теперь в списке', unknown: 'Хорошо, спрошу позже' }

/** «Сдала?» a couple of days after an exam with a second date (rule 46). */
export function ExamQuestion({ question, today }: { question: Question<Item>; today: ISODate }) {
  const update = useUpdateItem()
  const toast = useToast()
  const { exam, backup } = question
  const answer = (a: ExamAnswer) => {
    // a promise, not mutate's onSuccess: the card disappears at once, and callbacks of an unmounted card do not run
    update.mutateAsync(answerExam(question, a, today, new Date().toISOString())).then(
      () => toast({ text: REPLY[a], actionLabel: 'Вернуть', onAction: () => update.mutate(undoAnswer(question)) }),
      () => {}, // useRejectedWrites says it
    )
  }
  return (
    <Card>
      <div>
        <h2 className="m-0 text-base font-semibold [overflow-wrap:anywhere]">
          <span lang="de">{exam.title}</span> — сдала?
        </h2>
        <p className="m-0 text-cap text-ink2 tabular-nums">
          {`Был ${formatWeekdayDate(trackedDate(exam)!)}. Запасной термин ${formatWeekdayDate(trackedDate(backup)!)} появится, только если нет.`}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => answer('passed')}>
          Сдала
        </Button>
        <Button variant="secondary" onClick={() => answer('failed')}>
          Не сдала
        </Button>
      </div>
      <Button variant="quiet" onClick={() => answer('unknown')}>
        Пока не знаю
      </Button>
    </Card>
  )
}
