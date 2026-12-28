-- Life Hub · 0028 · second exam dates. A backup date stays hidden (`is_fixed` = false) until the first attempt is
-- answered «Не сдала» (rule 46). Only adds columns, so it is safe to run twice and before or after the deploy.

-- The first attempt this item is the backup for. No foreign key: a restore writes items in any order, and a lost first
-- attempt only means that nothing is asked.
alter table public.items add column if not exists backup_for uuid;
-- The answer to «Сдала?»; null — not known yet.
alter table public.items add column if not exists passed boolean;
-- «Пока не знаю»: do not ask before this day.
alter table public.items add column if not exists result_ask_on date;
