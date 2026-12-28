"""Full backup of the app user's data to data/backups/ (never committed). Local only, secret key.

    npm run backup

Free Supabase has no daily backups — run it after each import and every week or so. The file has the same
format as «Экспорт JSON» in Настройки, so it can be restored there («Восстановить из JSON»). Prints counts only.
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from zoneinfo import ZoneInfo

from supabase_rest import ConfigError, SupabaseError, SupabaseRest, config_from_env, load_env
from xl import DATA

# Every user table, parents first (the restore goes in this order).
TABLES = [
    "accounts", "weeks", "plan_stages", "core_programs", "habits", "habit_plan", "workout_templates", "workout_queue",
    "activity_types", "envelopes", "debts", "recurring", "people", "item_series", "items", "transactions", "actual_balances",
    "week_limits", "habit_marks", "daily_logs", "activities", "workout_sessions", "intake",
    "strength_sets", "measurements", "core_sessions", "core_tests", "course_criteria", "course_submissions", "notes", "wishlist", "reviews", "import_baseline",
]
FORMAT = "life-hub-backup"
VERSION = 8  # v2 (16.11.2026): + recurring, transactions.recurring_id / occurrence_date; v3 (18.11.2026): + accounts; v4 (19.11.2026): + core_programs, core_sessions, core_tests; v5 (19.11.2026): + habits, habit_plan, habit_marks, workout_templates, workout_queue; v6: + workout_sessions; v7 (20.11.2026): + item_series; v8 (29.12.2026): + course_criteria, course_submissions; the app still reads v1–v7


def backup_name(now: dt.datetime) -> str:
    """Berlin time to the second: two backups in one minute (before and after a write) never share a file."""
    return f"lifehub-backup-{now.astimezone(ZoneInfo('Europe/Berlin')):%Y-%m-%d-%H%M%S}.json"


def main() -> int:
    try:
        cfg = config_from_env(load_env())
        if not cfg.email:
            raise ConfigError("LIFEHUB_EMAIL не задан в .env.local")
        rest = SupabaseRest(cfg.url, cfg.secret_key)
        uid = rest.find_user_id(cfg.email)
        tables = {t: rest.select(t, "*", {"user_id": f"eq.{uid}", "order": "created_at.asc"}) for t in TABLES}
    except (ConfigError, SupabaseError) as err:
        print(f"✗ {err}")
        return 1
    now = dt.datetime.now(dt.timezone.utc)
    folder = DATA / "backups"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / backup_name(now)
    payload = {"format": FORMAT, "version": VERSION, "exported_at": now.isoformat(), "tables": tables}
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    total = sum(len(v) for v in tables.values())
    print(f"✓ бэкап: {path.relative_to(DATA.parent)} · {total} строк, {path.stat().st_size // 1024} КБ")
    print("  " + ", ".join(f"{t} {len(v)}" for t, v in tables.items() if v))
    return 0


if __name__ == "__main__":
    sys.exit(main())
