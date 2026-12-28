-- Life Hub · 0027 · reminders 2 days before a deadline (rule 46): Web Push to the installed app.
-- Every morning pg_cron finds the items of that day and pg_net hands them, with the devices, to the app's own
-- function /api/push on Vercel, which applies the rules of the list and sends. That function never gets a key to the
-- base. The one shared secret is made here (Vault «push_secret») and copied to Vercel as PUSH_SECRET.
-- Everything is in the schema private; the app reaches it only through the three functions at the end.
-- Safe to run twice: it may be applied by hand in the SQL Editor first.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'push_secret');
  end if;
end;
$$;

-- Devices. Not in the backup on purpose: an address belongs to one installation and is worthless after a restore.
create table if not exists private.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) <= 2000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  reminded_on date, -- the last day this device is done with
  created_at timestamptz not null default now()
);
alter table private.push_subscriptions enable row level security;

-- Calls to /api/push whose answer is not read yet.
create table if not exists private.push_requests (
  id bigint primary key,
  user_id uuid not null,
  day date not null,
  test boolean not null,
  created_at timestamptz not null default now()
);
alter table private.push_requests enable row level security;

-- When something is dated the given day (due_date, else happens_on — trackedDate in the app): the work of that day and
-- all study items, closed ones too. The steps of one assignment may lie on other days, and only the app's rules (42, 45)
-- know what is shown and which row stands for the assignment. Whole rows without the long texts: a column the rules
-- start to use later comes along by itself.
create or replace function private.push_items(uid uuid, on_day date)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(i) - array['user_id', 'notes', 'links', 'people', 'waiting_on', 'outcome', 'next_step', 'trap', 'synergy']
    order by i.sort_order, i.id), '[]'::jsonb)
  from public.items i
  where i.user_id = uid
    and (coalesce(i.due_date, i.happens_on) = on_day or i.sphere = 'study')
    and i.sphere in ('work', 'study')
    and exists (
      select 1 from public.items d
      where d.user_id = uid and d.sphere in ('work', 'study') and coalesce(d.due_date, d.happens_on) = on_day
    );
$$;

create or replace function private.push_send(uid uuid, is_test boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Berlin')::date;
  secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'push_secret');
  devices jsonb;
  items jsonb := '[]';
  request bigint;
begin
  if secret is null then
    raise exception 'push_secret is not in the Vault';
  end if;
  select jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into devices
  from private.push_subscriptions s
  where s.user_id = uid and (is_test or s.reminded_on is distinct from today);
  if devices is null then
    return;
  end if;
  if not is_test then
    items := private.push_items(uid, today + 2);
    if items = '[]'::jsonb then
      return;
    end if;
  end if;
  request := net.http_post(
    url := 'https://life-hub-rose-psi.vercel.app/api/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := jsonb_build_object('test', is_test, 'today', today, 'subscriptions', devices, 'items', items),
    timeout_milliseconds := 30000
  );
  insert into private.push_requests (id, user_id, day, test) values (request, uid, today, is_test);
end;
$$;

-- Runs every 10 minutes in the morning: reads the answers, then calls again for devices that are not done.
-- So a failed delivery is repeated the same morning, and a delivered one is not.
create or replace function private.push_tick()
returns void
language plpgsql
set search_path = ''
as $$
declare
  r record;
  u uuid;
  answer jsonb;
begin
  for r in
    select q.id, q.day, q.test, a.content
    from private.push_requests q join net._http_response a on a.id = q.id
    where a.status_code = 200 and a.content_type like 'application/json%'
  loop
    answer := r.content::jsonb;
    if not r.test then
      update private.push_subscriptions set reminded_on = r.day where id::text in (select jsonb_array_elements_text(answer -> 'done'));
    end if;
    delete from private.push_subscriptions where id::text in (select jsonb_array_elements_text(answer -> 'gone'));
    delete from private.push_requests where id = r.id;
  end loop;
  -- failed or never answered
  delete from private.push_requests q
  where q.created_at < now() - interval '5 minutes' or exists (select 1 from net._http_response a where a.id = q.id);

  for u in
    select distinct s.user_id from private.push_subscriptions s
    where not exists (select 1 from private.push_requests q where q.user_id = s.user_id and not q.test)
  loop
    perform private.push_send(u, false);
  end loop;
end;
$$;

-- What the app may do, only for its own user.
create or replace function public.save_push_subscription(endpoint text, p256dh text, auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in';
  end if;
  insert into private.push_subscriptions as s (user_id, endpoint, p256dh, auth)
  values ((select auth.uid()), save_push_subscription.endpoint, save_push_subscription.p256dh, save_push_subscription.auth)
  on conflict on constraint push_subscriptions_endpoint_key
  do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create or replace function public.delete_push_subscription(endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.push_subscriptions s where s.user_id = (select auth.uid()) and s.endpoint = delete_push_subscription.endpoint;
$$;

create or replace function public.send_test_reminder()
returns void
language sql
security definer
set search_path = ''
as $$
  select private.push_send((select auth.uid()), true);
$$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
revoke all on function public.delete_push_subscription(text) from public, anon;
revoke all on function public.send_test_reminder() from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;
grant execute on function public.send_test_reminder() to authenticated;
revoke all on function private.push_items(uuid, date) from public, anon, authenticated;
revoke all on function private.push_send(uuid, boolean) from public, anon, authenticated;
revoke all on function private.push_tick() from public, anon, authenticated;

-- 07:00–09:50 UTC = from 8:00 in Berlin in winter, 9:00 in summer. A job of the same name is replaced.
select cron.schedule('deadline-reminders', '*/10 7-9 * * *', 'select private.push_tick()');
