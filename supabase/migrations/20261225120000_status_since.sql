-- Life Hub · 0026 · items.status_since: when an item got its current status. «Im Review» is listed by how long a
-- task has been there (rule 44), and updated_at moves with every edit. Only adds a column; the app works without it
-- too (then it falls back to updated_at). Safe to run twice: it may be applied by hand in the SQL Editor first.

alter table public.items add column if not exists status_since timestamptz;

-- Work tasks that exist already: the last change is the best guess. The trigger is off for this one statement,
-- otherwise it would move updated_at of every task to now.
alter table public.items disable trigger items_set_updated_at;
update public.items set status_since = updated_at where sphere = 'work' and status_since is null;
alter table public.items enable trigger items_set_updated_at;

-- Set by the database on every status change, unless the writer sets it explicitly («Вернуть», restore of a backup).
create or replace function private.set_status_since()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status_since := coalesce(new.status_since, now());
  elsif new.status is distinct from old.status and new.status_since is not distinct from old.status_since then
    new.status_since := now();
  end if;
  return new;
end;
$$;

drop trigger if exists items_set_status_since on public.items;
create trigger items_set_status_since before insert or update on public.items
  for each row execute function private.set_status_since();
