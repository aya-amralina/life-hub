import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { write, type Op } from '@/app/offlineQueue'
import type { Tables, TablesUpdate } from '@/lib/db/types'
import { fetchAllPages, isMissingTable } from '@/lib/paging'
import { supabase } from '@/lib/supabase'

export type Criterion = Tables<'course_criteria'>
export type Submission = Tables<'course_submissions'>
/** null — the base has no tables for it yet (migration 0029 is not applied) */
export type Admission = { criteria: Criterion[]; submissions: Submission[] } | null

const KEY = ['admission'] as const

export function useAdmission() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<Admission> => {
      try {
        const [criteria, submissions] = await Promise.all([
          fetchAllPages((from, to) => supabase.from('course_criteria').select('*').order('sort_order').order('id').range(from, to)),
          fetchAllPages((from, to) => supabase.from('course_submissions').select('*').order('sort_order').order('id').range(from, to)),
        ])
        return { criteria, submissions }
      } catch (e) {
        if (isMissingTable(e)) return null
        throw e
      }
    },
  })
}

type Change =
  | { kind: 'criterion'; id: string; patch: TablesUpdate<'course_criteria'> }
  | { kind: 'submission'; id: string; patch: TablesUpdate<'course_submissions'> }
  | { kind: 'add'; row: Submission }
  | { kind: 'remove'; id: string }

/** The table row of a new submission: the base sets the owner and the timestamps itself. */
function insertValues(row: Submission): Record<string, unknown> {
  const values: Record<string, unknown> = { ...row }
  for (const column of ['user_id', 'created_at', 'updated_at']) delete values[column]
  return values
}

function toOp(c: Change): Op {
  switch (c.kind) {
    case 'criterion':
      return { table: 'course_criteria', action: 'update', id: c.id, values: c.patch }
    case 'submission':
      return { table: 'course_submissions', action: 'update', id: c.id, values: c.patch }
    case 'add':
      return { table: 'course_submissions', action: 'insert', values: insertValues(c.row) }
    case 'remove':
      return { table: 'course_submissions', action: 'delete', id: c.id }
  }
}

function apply(a: NonNullable<Admission>, c: Change): NonNullable<Admission> {
  const patched = <T extends { id: string }>(list: T[], id: string, patch: object) => list.map((r) => (r.id === id ? { ...r, ...patch } : r))
  switch (c.kind) {
    case 'criterion':
      return { ...a, criteria: patched(a.criteria, c.id, c.patch) }
    case 'submission':
      return { ...a, submissions: patched(a.submissions, c.id, c.patch) }
    case 'add':
      return { ...a, submissions: [...a.submissions, c.row] }
    case 'remove':
      return { ...a, submissions: a.submissions.filter((s) => s.id !== c.id) }
  }
}

/** One change of a criterion or a submission: optimistic, through the offline queue, rolled back when the server refuses it. */
export function useChangeAdmission() {
  const qc = useQueryClient()
  return useMutation({
    // one after another: two quick changes of one row must reach the server in order
    scope: { id: 'admission' },
    mutationFn: (change: Change) => write(toOp(change)),
    onMutate: async (change) => {
      await qc.cancelQueries({ queryKey: KEY })
      const before = qc.getQueryData<Admission>(KEY)
      qc.setQueryData<Admission>(KEY, (old) => (old ? apply(old, change) : old))
      return { before }
    },
    onError: (_e, _change, context) => qc.setQueryData(KEY, context?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
