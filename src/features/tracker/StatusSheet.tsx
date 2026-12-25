import { BottomSheet } from '@/components/ui/BottomSheet'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/components/ui/cn'
import { WORK_STATUSES } from '@/lib/constants'

/** A new work status in one tap. Erledigt closes the task as done, Verworfen — as not needed any more. */
export function StatusSheet({ open, title, status, onClose, onPick }: { open: boolean; title: string; status: string; onClose: () => void; onPick: (status: string) => void }) {
  return (
    <BottomSheet open={open} onClose={onClose} label="Статус">
      <p lang="de" className="m-0 text-base [overflow-wrap:anywhere]">
        {title}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {WORK_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => onPick(s)}
            className={cn('flex min-h-12 items-center rounded-xl border px-3 text-left active:bg-sub', status === s ? 'border-inv bg-sub font-semibold' : 'border-line2')}
          >
            <StatusBadge status={s} plain />
          </button>
        ))}
      </div>
    </BottomSheet>
  )
}
