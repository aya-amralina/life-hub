import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { write } from '@/app/offlineQueue'
import { supabase } from '@/lib/supabase'
import { fetchAllPages } from '@/lib/paging'
import type { Tables, TablesInsert, TablesUpdate } from '@/lib/db/types'

export type Item = Pick<
  Tables<'items'>,
  | 'id'
  | 'sphere'
  | 'title'
  | 'type'
  | 'status'
  | 'priority'
  | 'area'
  | 'due_date'
  | 'due_time'
  | 'ready_by'
  | 'starts_on'
  | 'happens_on'
  | 'happens_time'
  | 'is_fixed'
  | 'rollover_count'
  | 'outcome'
  | 'source_id'
  | 'week_id'
  | 'hours_est'
  | 'waiting_on'
  | 'people'
  | 'synergy'
  | 'trap'
  | 'data_status'
  | 'next_step'
  | 'done_at'
  | 'sort_order'
  | 'updated_at'
  | 'series_id'
  | 'step'
> & {
  /** when the item got its status; undefined while the base has no such column (migration 0026; the next three — 0028) */
  status_since?: string | null
  backup_for?: string | null
  passed?: boolean | null
  result_ask_on?: string | null
}

// List fields only: long texts (notes, links) are loaded on the item card. `outcome` is one line («что это дало»).
const LIST_FIELDS =
  'id, sphere, title, type, status, priority, area, due_date, due_time, ready_by, starts_on, happens_on, happens_time, is_fixed, rollover_count, week_id, hours_est, waiting_on, people, synergy, trap, data_status, next_step, outcome, source_id, done_at, sort_order, updated_at, series_id, step'

// Until migrations 0026 and 0028 are applied their columns do not exist: the list is then read without them.
const NEWER_FIELDS = [', status_since, backup_for, passed, result_ask_on', ', status_since', '']
let newer = 0
const isMissingColumn = (e: unknown) => (e as { code?: string } | null)?.code === '42703'

export type FullItem = Tables<'items'>

export const itemKeys = { all: ['items'] as const, one: (id: string) => ['items', 'one', id] as const }

function fetchItems(fields: string): Promise<Item[]> {
  // paged past max_rows (1000); id keeps the order (and so the pages) stable
  return fetchAllPages((from, to) =>
    supabase
      .from('items')
      .select(fields)
      .order('sort_order')
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('id')
      .range(from, to)
      .overrideTypes<Item[], { merge: false }>(),
  )
}

/** All items — the tracker derives its view from this one cache. */
export function useItems() {
  return useQuery({
    queryKey: itemKeys.all,
    queryFn: async (): Promise<Item[]> => {
      for (;;) {
        try {
          return await fetchItems(LIST_FIELDS + NEWER_FIELDS[newer])
        } catch (e) {
          if (!isMissingColumn(e) || newer === NEWER_FIELDS.length - 1) throw e
          newer++
        }
      }
    },
  })
}

/** A list row for an item created on the client (offline too): the id is made here, the rest are defaults. */
function listRow(values: TablesInsert<'items'> & { id: string }): Item {
  return {
    type: null, status: null, priority: null, area: null, due_date: null, due_time: null, ready_by: null, starts_on: null,
    happens_on: null, happens_time: null, is_fixed: null, rollover_count: 0, week_id: null, hours_est: null, waiting_on: null,
    people: [], synergy: null, trap: null, data_status: null, next_step: null, outcome: null, source_id: null, done_at: null,
    sort_order: 0, updated_at: new Date().toISOString(),
    ...values,
  } as Item
}

export function useCreateItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (item: TablesInsert<'items'>) => {
      const values = { id: crypto.randomUUID(), ...item }
      await write({ table: 'items', action: 'insert', values })
      return listRow(values)
    },
    onSuccess: (row) => qc.setQueryData<Item[]>(itemKeys.all, (old) => (old ? [...old, row] : [row])),
    onSettled: () => qc.invalidateQueries({ queryKey: itemKeys.all }),
  })
}

export type ItemChange = { id: string; patch: TablesUpdate<'items'> }

const REORDER = ['items', 'reorder']

/** Patch an item, or several at once (a deadline with its steps). Optimistic: the list updates instantly, rolls back on error. */
export function useUpdateItem() {
  return useItemPatches()
}

/** New places in the queue (rule 49). One move at a time: two quick ones must not reach the server in the wrong order. */
export function useReorderItems() {
  return useItemPatches({ mutationKey: REORDER, scope: { id: 'items-reorder' } })
}

function useItemPatches(options: { mutationKey?: string[]; scope?: { id: string } } = {}) {
  const qc = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: async (change: ItemChange | ItemChange[]) => {
      for (const { id, patch } of [change].flat()) await write({ table: 'items', action: 'update', id, values: patch })
    },
    onMutate: async (change) => {
      const patches = new Map([change].flat().map((c) => [c.id, c.patch]))
      await qc.cancelQueries({ queryKey: itemKeys.all })
      const prev = qc.getQueryData<Item[]>(itemKeys.all)
      qc.setQueryData<Item[]>(itemKeys.all, (old) =>
        old?.map((i) => {
          const patch = patches.get(i.id)
          if (!patch) return i
          const now = new Date().toISOString()
          // the base stamps a new status itself (trigger of 0026); the list shows it at once
          const since = 'status' in patch && patch.status !== i.status && i.status_since !== undefined ? { status_since: now } : {}
          return { ...i, updated_at: now, ...since, ...patch } as Item
        }),
      )
      // the open card's own copy too: reopened right after saving it must not show (and save back) the old values
      const prevOnes: FullItem[] = []
      for (const [id, patch] of patches) {
        const one = qc.getQueryData<FullItem | null>(itemKeys.one(id))
        if (!one) continue
        prevOnes.push(one)
        qc.setQueryData<FullItem>(itemKeys.one(id), { ...one, ...patch } as FullItem)
      }
      return { prev, prevOnes }
    },
    onError: (_e, _change, ctx) => {
      if (ctx?.prev) qc.setQueryData(itemKeys.all, ctx.prev)
      for (const one of ctx?.prevOnes ?? []) qc.setQueryData(itemKeys.one(one.id), one)
    },
    onSettled: () => {
      // moves still on their way: reading now would flash the old order, the last one reads
      if (options.mutationKey && qc.isMutating({ mutationKey: REORDER }) > 1) return
      return qc.invalidateQueries({ queryKey: itemKeys.all })
    },
  })
}

/** The whole row for the item card (notes, links). */
export function useItem(id: string | undefined) {
  return useQuery({
    queryKey: itemKeys.one(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<FullItem | null> => {
      const { data, error } = await supabase.from('items').select('*').eq('id', id!).maybeSingle()
      if (error) throw error
      return data
    },
  })
}

/** Only own items (created in the app, source_id null) can be deleted; imported ones are closed instead. */
export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('items').delete().eq('id', id).is('source_id', null)
      if (error) throw error
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: itemKeys.all })
      qc.setQueryData<Item[]>(itemKeys.all, (old) => old?.filter((i) => i.id !== id))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: itemKeys.all }),
  })
}
