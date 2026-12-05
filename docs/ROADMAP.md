# Roadmap

Remaining work, split by the model that should do it. Every task ends with `npm run lint && npm run build` green, `HANDOFF.md` updated, one conventional commit. Follow the patterns in `CLAUDE.md`.

## Очередь (обновлено 2026-12-05)

Сделано: задачи, привычки (M7), финансы срезы 1, 1.1a, 1.1b и выбор счёта на «Операциях».

Дальше по порядку:
1. **Push-напоминания по задачам** (этап B, в работе): Web Push через Edge Function и pg_cron, кнопка в «Ещё», тестовое уведомление, повторяющиеся задачи.
2. **Финансы срез 2 «Обзор»** (только после слова владельца): период день / неделя / месяц / год / свой, кольцевая диаграмма по категориям, фильтр счёта, переход к операциям, история переводов.
3. **Финансы срез 3**: регулярные платежи, «Скоро платить», «Оплатить».
4. **Календарь**.
5. **Отчёты** (задачи и финансы за период).
6. **Теги** операций.
7. **Объединение категорий** (перенос операций из одной в другую).
8. **Автобэкапы** (экспорт по расписанию без ручного нажатия).
9. **Telegram** как резервный канал напоминаний.

## Opus-level (design-heavy, risky)

1. **Recurrence engine.** Replace `src/lib/recurrence.ts` with full RRULE support (BYMONTHDAY, last day of month, COUNT/UNTIL, "every N days after completion"), plus a custom-rule editor in the task sheet. Accept: unit-style checks for month-end and DST-free date math; existing presets keep working; `complete_task` contract unchanged.
2. **Import scripts** (Node, run locally, read from `private/`): Todoist CSV → projects/sections/tasks/labels; `private/SEED_habits_goals.yaml` → habits, month plan, monthly goals + criteria, annual goals, `habit_rules`; Google Sheets xlsx → `habit_logs` history. Accept: idempotent re-run, dry-run flag, nothing from `private/` committed, counts printed.
3. **Habit analytics SQL, part 2.** Weekly rating (strong / medium / minimal days against `habit_rules.week_target`), "two weak days in a row" warning, criteria progress from linked habits. Accept: SQL functions with `security invoker`, covered in `rls_check.sql`, numbers match a hand-checked month.
4. **Reminders delivery.** Web Push subscription flow (VAPID), Edge Function sender, pg_cron every minute over `reminders`, optional Telegram channel; reminders created from task due time, events and recurring payments. Accept: push arrives on an installed phone PWA; `sent_at` set once; grants for `service_role` added explicitly.
5. **Offline write queue.** Persist mutations (TanStack Query persistence or a custom queue in IndexedDB) and replay on reconnect with conflict rule "last write wins by `updated_at`". Accept: create/complete a task in airplane mode, it syncs after reconnect without duplicates.
6. **Timezone from settings.** Replace the `APP_TZ` constant with `user_settings.timezone`; sync theme and week start with `user_settings`. Accept: changing timezone in settings moves "today" correctly.

## Sonnet-level (pattern copying)

1. **Tasks polish.** Subtasks in the sheet, rename/delete/reorder sections and projects, project color, label manager, completed-tasks report from `task_completions`, saved filters, sidebar project list on desktop. Accept: each action optimistic with rollback.
2. **Habits UI.** Done (M7): edit/archive habit, per-habit month % column, day chart, rules panel, monthly goals with criteria and "copy from previous month". Left: minutes + note per cell (long press), notes and "top 3 tasks" (`month_plans`), yearly overview (`habit_year_overview`), annual goals screen. Accept: all figures come from SQL functions.
3. **Finance UI** (in progress, owner-approved plan of 2026-12-05: slice 1 done = accounts, categories, operations list, quick-entry sheet, transfers, hide balances; 1.1a done = balance adjustments, multi-currency accounts and transfers, delete-or-archive; 1.1b done = category grid with colored icons, `+`/`−` keypad, «последняя» date chip, account picker on Operations; next: slice 2 overview with period day/week/month/year/custom, SVG donut by category, account filter, drill-down to operations, transfer history and «Создать перевод» on accounts (SQL `finance_period_summary` / `finance_period_categories` over a date range); slice 3 recurring payments with RPC `pay_recurring_payment`; later: tags, receipt photos, charts over time, reminders with push; budgets, multi-currency, bank sync out of scope) per the spec in `BRIEF.md` section 3: home with Расходы/Доходы tabs, period switch, donut by category, account picker with "Итого" and hide-balance toggle, add-operation sheet with calculator, accounts with transfers, categories, tags, recurring payments. Accept: amounts stored as minor units, balances read from `account_balances`, transfers respect the CHECK constraint.
4. **Calendar.** Month / week / day views of `events` plus tasks with due dates, tap to add, "important" marker. Accept: works at phone width, no horizontal page scroll.
5. **Charts.** Pick one small chart library (or inline SVG) and use it for habits and finance. Accept: readable in dark and light themes.
6. **Settings screen** backed by `user_settings`: currency, week start, hide balances, habit rules.
7. **JSON export / backup** of all tables to a downloadable file; import of the same file.
8. **Empty / error / offline states** review on every screen; offline banner.
9. **Generated types.** Replace `src/data/database.types.ts` with `npm run db:types` output once the CLI is linked; fix any type drift.
