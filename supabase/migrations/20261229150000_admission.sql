-- Life Hub · 0029 · admission to the exams («Допуск», rule 48): what every course asks for (homework, labs, tests) and
-- each submission with its result. Everything counted from them (still needed, may be missed) is computed in the app.
-- Safe to run twice: it may be applied by hand in the SQL Editor first.

-- One requirement of a course; a course may have several (homework points and a Zwischentest).
create table if not exists public.course_criteria (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course             text not null check (length(btrim(course)) > 0),
  title              text not null check (length(btrim(title)) > 0),
  -- points: a sum of points; count: a number of passed submissions; none: the course asks for nothing
  kind               text not null check (kind in ('points', 'count', 'none')),
  -- the threshold: points or a number of submissions, or a share of all points; both null — not known yet
  required           numeric(7, 2) check (required >= 0),
  required_percent   numeric(5, 2) check (required_percent between 0 and 100),
  -- all points of the course; null — the sum over its submissions
  total_points       numeric(7, 2) check (total_points >= 0),
  -- points known only as one sum, for submissions with in_sum; null — the sum is not known
  carried_points     numeric(7, 2) default 0 check (carried_points >= 0),
  -- count: a submission passes from this share of its points; null — handing it in is enough
  item_pass_percent  numeric(5, 2) check (item_pass_percent between 0 and 100),
  rule               text,
  clarify            text,
  sort_order         integer not null default 0,
  source_id          text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (user_id, source_id)
);
alter table public.course_criteria enable row level security;
revoke all on table public.course_criteria from anon, public;
grant select, insert, update, delete on table public.course_criteria to authenticated;
grant select, insert, update, delete on table public.course_criteria to service_role;  -- secret key (backup), bypasses RLS

create table if not exists public.course_submissions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  criterion_id  uuid not null references public.course_criteria (id) on delete cascade,
  title         text not null check (length(btrim(title)) > 0),
  due_date      date,
  due_time      time,
  status        text not null default 'open' check (status in ('open', 'done', 'missed')),
  points        numeric(7, 2) check (points >= 0),
  max_points    numeric(7, 2) check (max_points >= 0),
  -- its points are already inside carried_points of the criterion
  in_sum        boolean not null default false,
  -- may not be missed
  mandatory     boolean not null default false,
  -- voluntary or unconfirmed: never counted on, but its points count once it is done
  optional      boolean not null default false,
  sort_order    integer not null default 0,
  source_id     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, source_id)
);
alter table public.course_submissions enable row level security;
revoke all on table public.course_submissions from anon, public;
grant select, insert, update, delete on table public.course_submissions to authenticated;
grant select, insert, update, delete on table public.course_submissions to service_role;  -- secret key (backup), bypasses RLS
create index if not exists course_submissions_criterion_idx on public.course_submissions (criterion_id, sort_order);

-- 4 owner policies and the updated_at trigger; skipped when a run by hand made them already
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'course_criteria') then
    call private.add_owner_policies('public.course_criteria');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'course_submissions') then
    call private.add_owner_policies('public.course_submissions');
  end if;
end;
$$;
