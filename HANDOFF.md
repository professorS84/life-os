# Handoff

Updated: 2026-12-05, after stage C (finance slice 2 «Обзор»). Original build: 2026-11-16 (milestones M1 to M6).

## Где остановились и что дальше

- **Сделано 2026-12-05, этап A**: тестовые финансовые данные удалены из боевой базы (категории и другие модули не тронуты); на «Операциях» выбор «Итого ▾» (итог по валютам, «Итого в XXX», каждый счёт с остатком, выбор запоминается на устройстве); срез 1.1b: сетка категорий с цветными иконками, калькулятор «+/−» на клавиатуре, чип «Последняя» (дата последней введённой операции).
- **Сделано 2026-12-05, этап B**: push-напоминания по задачам. Кнопка «Включить уведомления» и «Тестовое» в «Ещё», выбор «Когда напоминать». Напоминание приходит по каждой открытой задаче со временем, в том числе повторяющейся.
- **Сделано 2026-12-05, этап C**: финансы срез 2 «Обзор» (новая первая вкладка): расходы / доходы за день, неделю (с понедельника), месяц, год или свой период со стрелками; фильтр «Итого» / счёт (тот же выбор, что на «Операциях»), переключатель валюты; кольцевая диаграмма и список категорий с суммой и %, сравнение с прошлым таким же периодом; категория открывает свои операции; «Не учтено (корректировки)» отдельной строкой. На «Счетах»: «Создать перевод» и «История переводов».
- **Сейчас**: владелец проверяет этап B (push) и этап C («Обзор») на iPhone, чеклисты ниже в разделах «Push reminders, stage B» и «Finance slice 2, stage C». Срез 3 не начинать без слова владельца.
- **Очередь** (подробно в `docs/ROADMAP.md`, раздел «Очередь»): срез 3 регулярные платежи, календарь, отчёты, теги, объединение категорий, автобэкапы, Telegram как резерв для напоминаний.
- **Перед любой миграцией**: напомнить владельцу сделать экспорт («Ещё» → «Экспорт») и дождаться подтверждения.

## State

- `npm run lint && npm run build`: green.
- Supabase project `life-os` (ref `pqhadixylpcyuftnnczg`, eu-central-1): versions equal the file names in `supabase/migrations/`.
- Git: `main`, remote `origin` = public GitHub repo `professorS84/life-os` (Pages deploy). Nothing from `private/` or `.env*` is tracked (`.env.example` only).
- Supabase: 15 migrations applied (last: `20261205200244_finance_overview`). `rls_check.sql` and `overview_check.sql` passed after it; `push_check.sql` and `finance_check.sql` after earlier ones. Edge Function `push` deployed (version 1, `verify_jwt` off). pg_cron job `push-tick` runs every minute.

## Done

- **M1** Scaffold: Vite/React/TS/Tailwind v4, ESLint + Prettier, PWA (manifest, icons, offline shell, cached reads), HashRouter, shell with bottom tabs / sidebar, dark/light/system theme, env handling, Pages workflow.
- **M2** Docs: `CLAUDE.md`, `docs/DECISIONS.md`, `docs/SETUP.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md` (Russian, for the owner).
- **M3** Database: all modules (core, tasks, habits, finance, calendar), per-user default seed via trigger, RPC functions, RLS test, types.
- **M4** Auth: login screen, session guard, sign-out (Ещё tab).
- **M5** Tasks reference slice: Today (overdue + "Перенести на сегодня"), Inbox with sections, Upcoming (week strip), projects list and project view, quick add (`p1`..`p4` suffix), task sheet (priority, date chips, date/time, recurrence presets, labels, project/section, delete), complete with undo, recurring tasks advance.
- **M6** Habits month grid: toggle cells, day % row with productive-day highlight, month KPIs, add habit.
- **M7** Habits UI: month chart, per-habit month %, day rules / focus panel, habit edit sheet, monthly goals tab (details below).

## Not verified

- **No screen was run in a browser.** The preview browser refused to open localhost in the first session, and there is no user account yet (creating one was left to the owner). The UI is linted, type-checked and built only. First thing next session: `npm run dev`, sign in, click through Tasks and Habits, fix what breaks.
- The Pages workflow has not run (no remote).
- PWA install and offline behaviour were not tested on a phone.

## Known gaps

- `src/data/database.types.ts` is generated (MCP `generate_typescript_types`). Regenerate after every migration; helpers are in `src/data/rows.ts`.
- Timezone is the constant `APP_TZ`; `user_settings` is seeded but not read by the UI yet.
- Recurrence engine covers presets only (daily, weekdays, weekly, monthly, yearly, INTERVAL, BYDAY).
- Subtasks, section/project rename and delete, label management: schema ready, no UI.
- Security advisor: only `auth_leaked_password_protection` remains. It is an Auth dashboard setting (Authentication → Sign In / Providers → password security); the leaked-password check may require a paid plan. Not changed.

## Owner must do (details in `docs/SETUP.md`)

1. Create his user in the Supabase dashboard and disable public signups.
2. `gh auth login`, create the private repo, add two Actions secrets, enable Pages.

## Next step

Follow `docs/ROADMAP.md`. Suggested order: smoke-test signed-in screens (habits tracker and goals tab first, after the import) → finance UI (Sonnet).

## Post-deploy fixes (2026-12-03)

Done, each one commit, lint + build green after each:

1. iPhone safe areas: top inset moved from the scroll container to the wrapper above it, so the sticky task tabs and page titles no longer sit under the status bar / Dynamic Island. `viewport-fit=cover` was already set; bottom nav already used `pb-safe`. Root height uses `100dvh`.
2. Habits: long names wrap (fixed 160 px sticky column) instead of truncating.
3. Habits/Tasks loading: with `networkMode: 'offlineFirst'` a failed request offline paused its retry and stayed "loading" forever. Now: 15 s request timeout (`src/data/client.ts`), cached data stays visible with a "saved data" banner when refresh fails, offline without cache shows a Russian message + «Повторить» (same guard added to `TaskData`).
4. Types regenerated from the live schema, typecheck clean.
5. Migration `revoke_rls_auto_enable`: advisor warnings gone.
6. Sign-out clears the TanStack cache and the service-worker cache `supabase-rest`.
7. Keep-alive (below).
8. `npm audit`: see below.

### Not verified

- **None of items 1 to 3 and 6 were checked on a real iPhone or in standalone PWA mode.** They are lint/type/build checked only. Check on the phone: titles clear of the Dynamic Island, task tabs visible and tappable, long habit names, airplane-mode behaviour of Habits, and after sign-out that `caches.keys()` no longer lists `supabase-rest`.
- If the old service worker is still installed on the phone, close and reopen the app once to pick up the new build.

### npm audit

- Before: 6 vulnerabilities (1 critical, 5 moderate). **All are dev-only dependencies**; `npm audit --omit=dev` reports 0, so nothing ships in the app bundle.
- The critical one, `cross-spawn` (command injection when spawning batch files on Windows), is a dev tool dependency pulled in by eslint and workbox-build.
- Applied `npm audit fix` (no `--force`): changed only `package-lock.json` (`cross-spawn` 7.0.6 → 7.1.2, `terser` 5.51.2 → 5.51.4). Build still green.
- Remaining: 4 moderate (`glob`, `minimatch` inside `workbox-build`, which `vite-plugin-pwa` 2.x requires). The only offered fix is `--force`, which downgrades `workbox-build` to 7.3.0 (breaking, conflicts with the plugin's peer range). Not applied. Risk is build-time only (denial of service / path handling in glob patterns the build itself controls). Re-check when `workbox-build` or `vite-plugin-pwa` publish a release that bumps `glob`.

## Keep-alive (Supabase Free pause)

- `public.ping()` (migration `20261203140318_keepalive_ping.sql`) and `.github/workflows/keepalive.yml` (cron every 3 days at 06:17 UTC + manual `workflow_dispatch`) call `POST /rest/v1/rpc/ping` with the publishable key from the secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **TODO ~2 days after the push: open GitHub → Actions → "Supabase keep-alive" and confirm a run happened and is green.** If no run appeared, start one with "Run workflow" and read the log.
- **GitHub disables scheduled workflows in a public repository after 60 days without repository activity** (commits, issues, PRs). Then the cron stops silently and the project can pause. Fix: push any commit or re-enable the workflow in the Actions tab. Worth a calendar reminder around day 50.

## Habits UI (M7, 2026-12-03)

Module `src/features/habits/`, tabs «Трекер» (`/habits`) and «Цели месяца» (`/habits/goals`). The selected month is the URL parameter `?m=YYYY-MM-01` and is shared by both tabs.

- **Month chart** (`MonthChart.tsx`, CSS bars, no library): one bar per day = `habit_month_days.percent`; accent bar = productive day; dashed line = `habit_rules.productive_min_percent` (default 50). Next to it: month % and marks done / possible (`habit_month_summary`), productive days so far, same month last year.
- **Per-habit %** column, pinned to the right edge of the grid: `habit_month_totals.percent` = done marks / days the habit is active in the month (`started_on <= day < archived_on`), computed in SQL (migration `habit_month_totals_percent`, new columns `active_days`, `percent`; only logs on active days count). Accent when ≥ the threshold. The «% за день» row ends with the month %.
- **Rules panel** (`HabitRules.tsx`): «Правила дня» = `habit_rules.rules_text`, «Фокус» = `habit_rules.focus_text`. Read-only; each block is hidden when its key is missing or empty (`src/data/settings.ts`).
- **Habit sheet** (`HabitSheet.tsx`, tap the habit name): name, emoji, Делать / Избегать, key (core) habit, min minutes, start date, «Больше не отслеживать» (sets `archived_on`, keeps history) / «Вернуть», delete with confirm (deletes logs too). Writes on blur / change, no Save button.
- **Monthly goals** (`GoalsPage.tsx`, `GoalSheet.tsx`, `src/data/goals.ts`): goal cards with done toggle, description with preserved line breaks (long text clamps to 6 lines with «Показать полностью»), focus, done rule, criteria. Criterion without target = checkbox (`manual_count` 0/1); with target = counter with −/+; linked to a habit = read-only count from `habit_month_totals.done_count`. Sheet edits everything on blur, adds/deletes criteria, deletes the goal. «Скопировать цели с прошлого месяца» calls `copy_monthly_goals` (asks first if the month already has goals, since the RPC appends).

### Not verified

- **Not run in a browser.** The built-in preview browser refused to open the dev server on localhost (same as the first session), and shell requests to the local port failed too. Lint, typecheck and build are green; the new SQL was checked on the live data read-only under the owner's identity (per-habit percent matches done / active days) and by `rls_check.sql`.
- At the time of this change the import had not run yet (2 habits, no goals, `rules_text` empty), so the chart, goals tab and rules panel were not seen with real data.
- To check: `npm run dev`, sign in, open Привычки: chart and % column, tap a habit name (edit, archive, return), switch months, open «Цели месяца»: add a goal and criteria, toggle done, copy from the previous month, a multi-line description.

## Data import (2026-12-03)

One-off import of the owner's data (habit tracker xlsx, YAML seed, Todoist CSV). Scripts and SQL stay in gitignored `private/import/`; nothing personal is in git.

- Created: 19 habits, 3143 habit marks over 11 months (2026-01..2026-11), 100 monthly goals (51 criteria on the latest month), 19 annual goals, 6 month plans, rule and focus texts in `habit_rules`; 5 projects + Inbox, 20 Inbox sections, 38 open tasks (23 label links, 3 reminders). Test data from earlier sessions was deleted first.
- Verified: row counts and per-table md5 checksums equal the dry run; Supabase security advisor shows only the old `auth_leaked_password_protection` warning.
- Productive days per month under the current rule are low (0..14), mostly because the rule needs every core habit and applies today's core set to old months. This is expected, not an import error.
- Not imported: the previous year's December, weekly goals, an always-empty "goal" column. Ambiguous recurrences were set to monthly. Reminders are stored but nothing delivers them yet.
- Migration `project_description` (one column, `projects.description`).

### To check on the phone

- Привычки: month chart and % column for several months; the first months have empty rows for habits that did not exist yet; rules and focus blocks are visible.
- Цели месяца: goals for 2026-01..2026-11, long descriptions keep their line breaks; the latest month has criteria.
- Задачи: projects, Inbox sections, recurring tasks move to the next date when completed.

## Follow-ups (2026-12-03, evening)

- **JSON export**: «Ещё» → «Экспорт» (`src/data/export.ts`, `src/lib/download.ts`). No secrets: `push_subscriptions`, `user_id`, `telegram_chat_id` are left out. Not run against live data yet; try it on the phone (share sheet → Save to Files).
- **Side gutter**: `--gutter` (24px, 32px from `md`, at least the left/right safe-area) in `src/index.css`, used by `Page`, the tab strips and the habit grid. Touch devices get 16px inputs so iOS does not zoom on focus. The regression could not be reproduced (Chromium showed 16px, never changed in git); the zoom is the likely cause. **Check on the iPhone**: gutters on Tasks and Habits, no zoom after tapping the add field.
- `tsconfig.tsbuildinfo` is untracked and ignored.
- Data: `habits.started_on` set to the first sheet month for three habits: Осознанность и самоконтроль 2026-03-01, Изучение мира 2026-02-01, Общение с близкими 2026-03-01 (the other 16 stay 2026-01-01). No log lies before its habit start; the update touched only `habits` (3150 marks in the table at that moment).

## Recovery without AI (2026-12-04)

Goal: anyone (a developer or another model) can rebuild the app and data from this repo alone.

- `AGENTS.md`: tool-neutral agent guide (stack, rules, folders, commands, how to verify). `CLAUDE.md` is now `@AGENTS.md` plus Claude-only notes; edit `AGENTS.md`.
- `docs/RECOVERY.md` (Russian): GitHub + Pages, new Supabase project, migrations, user + closed signups, secrets (names and where to get them only), data restore, checks, weekly backups, SQL dumps, troubleshooting table, and the result of the test restore.
- `scripts/restore.mjs` / `npm run db:restore -- <file> [--dry-run]`: restores a JSON export into an empty project as the owner (publishable key, no service-role key). Details in `docs/DECISIONS.md`.
- Fixes found on the way: migration `revoke_rls_auto_enable` now skips when `public.rls_auto_enable()` is missing (it failed on a fresh project); `db:push` / `db:types` pass `--remote` (Supabase CLI v3 targets the local stack by default).
- **Test restore passed** on a throwaway project with the real 2026-12-04 export: 9 migrations, `rls_check.sql`, 3594 rows, all counts equal, row checksums equal to production for every row that existed at export time; refusal on a non-empty target, rollback after a mid-run failure and re-run all verified. Numbers in `docs/RECOVERY.md`.
- Not verified: `npm run db:push` through the CLI on a new project, signing into the built app on a restored project, `supabase db dump` / `pg_dump`.
- Fixed (2026-12-05): on a fresh project `authenticated` kept INSERT/UPDATE/DELETE on the view `account_balances` (Supabase default privileges; the finance migration revoked only from `public, anon`). Migration `20261204222324_account_balances_read_only` revokes them; it is idempotent and a no-op on production (applied there through MCP, grants before and after identical: `REFERENCES, SELECT, TRIGGER, TRUNCATE`). `rls_check.sql` now asserts the view is read-only and passed on production. Not re-run on a fresh project (the test project is deleted).
- Grants were compared between the fresh and the production project for `anon`, `authenticated` and `public` only, not for `service_role`.

## Finance slice 1 (2026-12-05)

Plan agreed with the owner (3 slices; defaults accepted: RUB only for now, no import from the old app, transfers are neither income nor expense, archive instead of delete, flat categories, recurring = expense/income only). Slices 2 (month analytics) and 3 (recurring payments) are in `docs/ROADMAP.md`.

- **DB** (migration `finance_core`): trigger `check_transaction` (currency = account currency, transfers in one currency with `to_amount = amount`, category kind = transaction kind; `check_violation` → HTTP 400, never retried), view `balance_totals` (per currency, active accounts with `include_in_total`), RPC `finance_day_totals(from, to)`. No new tables or columns: export, `restore.mjs` unchanged.
- **Checks**: `supabase/tests/finance_check.sql` (made-up accounts and amounts inside BEGIN/ROLLBACK: balances, total, day totals, resend without duplicate, 5 trigger rejections) and the extended `rls_check.sql` both passed on production, nothing left behind (accounts count 0 inside and after). Money helpers (`src/lib/money.ts`) checked with a throwaway Node script.
- **UI** `src/features/finance/`: tabs «Операции» (`/finance`, month in `?m=` like habits), «Счета», «Категории».
  - Операции: total balance, operations grouped by day with SQL day totals, «+» button opens `TransactionSheet`: Расход / Доход / Перевод, amount on its own keypad (desktop keyboard works too), category chips, account chips (default = account of the last entered operation), date chips Сегодня / Вчера / Позавчера + date field (no future dates), note. Tap an operation to edit or delete it.
  - Счета: balances from `account_balances`, «Всего» from `balance_totals`, add (name, type, current balance), edit on blur, «Учитывать в общем итоге», archive (`accounts.hidden`) / return, delete only without operations (FK error → toast).
  - Категории: list per kind, one-line add, sheet with emoji + name, archive / return.
  - Eye button hides balances (`user_settings.hide_balances`), operation amounts stay visible.
- Writes: client ids + `upsert(..., { ignoreDuplicates: true })` (= `on conflict do nothing`), mutations never retried (`App.tsx`), rollback + Russian toast on a rejected write; balances, totals, day totals refetched after each write (`invalidate` option of `useOptimisticMutation`).

### Not verified

- **Not run in a browser**: the built-in preview still refuses localhost (dev server was up), and the finance screens need the owner's sign-in on the production project, where test data must not be created. Lint, typecheck, build, SQL checks are green.
- To check on the iPhone: Финансы → Счета: add a card and cash with current balances; Операции: «+», type an amount, pick a category, «Добавить» (should take a few seconds); the day header total and «Всего» update; edit and delete an operation; a transfer between accounts; the eye button; archive a category and an account; the keypad and sheet fit the screen above the home indicator.

## Finance slice 1.1a (2026-12-05)

The owner checked slice 1 against the old finance app (screenshots, not in the repo) and asked for fixes. Plan: 1.1a (this), then 1.1b (category grid with colored icons, `+`/`−` on the keypad, «последняя» date chip), then slice 2 (overview: period day/week/month/year/custom, donut by category, account filter, transfer history), then slice 3 (recurring payments). History import from the old app is cancelled.

- **DB** (migration `finance_adjust_multicurrency`): kind `adjustment` (signed amount, balance only, never in day / period totals), `account_balances` counts it; RPC `set_account_balance(account, target, id, date)` writes the difference computed in SQL, idempotent by id; trigger `check_transaction` now allows transfers between currencies (`to_amount` entered separately; same currency still needs `to_amount = amount`); trigger `check_account_currency` forbids changing the currency of an account that has transactions or recurring payments. No new tables or columns.
- **Checks**: the migration was dry-run together with `finance_check.sql` inside BEGIN/ROLLBACK, then applied; afterwards `finance_check.sql` (now also: RUB→USD transfer, currency change refused, adjustment exact + idempotent + not in totals, adjustment with category refused, negative expense refused) and `rls_check.sql` (B cannot adjust A's account, anon cannot call the RPC) passed. Money helpers checked with RUB / USD / JPY (0 decimals) / KWD (3 decimals) in a throwaway Node script.
- **Owner's categories**: added straight to production with one SQL statement (not in migrations, seed or repo): 13 expense + 2 income names, no duplicates of the 9 defaults; expense `sort` follows the owner's order. Icons and colors come in 1.1b.
- **UI**: account currency picked on creation from a searchable list (`Intl.supportedValuesOf`, Russian names, RUB / USD / EUR first), fixed afterwards; decimals per currency (`minorDigits`); transfer between currencies shows «Списано» / «Зачислено», the keypad types into the selected one; account sheet «Изменить остаток» (real balance → adjustment for today, toast with the difference), opening balance read-only; delete account / category: without operations after a confirm, with operations only archive (the dialog says how many); adjustments appear in the list as «Корректировка остатка» and open a read-only view with delete.

### Not verified

- Not run in a browser (same reasons as slice 1). Lint, typecheck, build and SQL checks are green.
- To check on the iPhone: create a USD (or other) account with the search; a transfer RUB → USD with two amounts; «Изменить остаток» on a card (the list shows the correction, the day total does not change); delete an account / category with and without operations; the sheet still fits the screen with two amount rows.


## Finance stage A (2026-12-05)

- **Test data removed**: the owner's test finance rows were deleted from production in one transaction (accounts 2 → 0, operations 5 → 0 incl. 1 adjustment and 1 transfer, recurring payments 0); categories 24, tasks 39, habits 19, reminders 3 unchanged.
- **Account picker** on «Операции»: the balance card is a button «Итого ▾» opening a list: «Итого» (one line per currency, no conversion), «Итого в XXX» for each currency when there are several, then every active account with its balance («не в итоге» marked). One account picked: its balance, its operations and transfers on both sides (−leaving / +arriving), day totals from `finance_day_totals(from, to, account)` (migration `finance_day_totals_account`). A currency picked: that currency's total and rows. The choice is stored per device (localStorage `finance.view`); a new operation defaults to the picked account. The eye button still hides balances.
- **Slice 1.1b**:
  - category grid in the add sheet: colored circles with icons and names, up to three rows scrolling sideways, tap again to clear; operation rows and the Categories screen show the same icons;
  - category sheet: 12-color palette (CSS tokens `--cat-*` in `index.css`, key in `categories.color`) and 45 curated lucide icons (key in `categories.icon`; an old emoji still renders; no icon = first letter);
  - keypad is a calculator: `+`, `−`, `=`; the sum is shown under the amount and saved as the result (`evaluateAmount` in `money.ts`, integer minor units per term, result must be > 0);
  - date chip «Последняя, D мес.» = date of the last entered operation (not a correction), shown when it is older than «Позавчера».
- **Owner's categories** got icons and colors by meaning straight in production (data only, names not in the repo).
- **Checks**: migration dry-run with day-total asserts inside BEGIN/ROLLBACK, then applied; `finance_check.sql` extended (per-account day totals). `evaluateAmount` checked with a throwaway Node script (RUB, JPY, trailing operator, zero / negative result).

### Not verified

- Not run in a browser (the preview refuses localhost; screens need the owner's sign-in). Lint, typecheck, build and SQL checks are green.
- To check on the iPhone: «Итого ▾» → pick an account, then «Итого», then a currency (with two currencies); the picked account survives closing the app; transfers show on both accounts; the category grid scrolls sideways and the keypad stays on screen; `150 + 30 − 20` → «= 160 ₽», «Добавить» writes 160; «Последняя» appears after entering an operation dated several days ago.

## Push reminders, stage B (2026-12-05)

What existed: tables `reminders` (3 imported rows, absolute moments, never delivered) and `push_subscriptions` (empty, RLS owner), task fields `due_date` + `due_time` + `recurrence`, `user_settings.timezone`. No sender, no cron, no service-worker push code.

- **DB** (migration `push_reminders`): extensions `pg_cron`, `pg_net`; `user_settings.reminder_offset_min`; table `push_deliveries` (send log and queue, unique `(task_id, fire_at)`, RLS: owner reads and may insert only a queued `test` row); `private.push_tick()` (queues due task reminders and fresh `reminders` rows, expires stale queue, trims logs, wakes the function), `private.push_claim()`, `private.push_report()`; cron job `push-tick` every minute; Vault secret `push_dispatch_secret`.
- **Edge Function** `supabase/functions/push/index.ts`, deployed through MCP with `verify_jwt` off: GET → VAPID public key (pair created in Vault on first call), POST dispatch with the bearer token from Vault → claim, send with `web-push`, report; 404 / 410 deletes the subscription.
- **Configured in production** (not in the repo): Vault `push_function_url`; VAPID keys generated by the function. Steps for a new project are in `docs/RECOVERY.md`.
- **Client**: `public/push-handler.js` (push → notification with tag, click → opens «Сегодня»), imported into the generated service worker; `src/lib/push.ts` (support check, subscribe / unsubscribe), `src/data/push.ts`, «Ещё» → «Уведомления» (`src/features/more/Notifications.tsx`): enable for this device, test, disable, «Когда напоминать», status of the last test.
- **Checks**: migration dry-run with `push_check.sql` in BEGIN/ROLLBACK, then applied; afterwards `push_check.sql` (queue once, repeated tick, imported reminder at the same moment, moved task reminds again, offset, completed and late-created tasks skipped, claim once, report + gone subscription deleted, RLS: owner reads / inserts only a test, another user sees nothing, no access to private functions) and the extended `rls_check.sql` passed; security advisor: nothing new. Function: GET returned a key, POST without token 403, POST with the Vault token from pg_net 200 `{claimed: 0}`; cron runs succeed every minute.

### Not verified

- **No real push was delivered yet**: there is no subscription until the owner enables it on the phone, and writing a throwaway subscription to production was refused. The send step (`web-push` inside Deno) runs for the first time with the owner's test. If it fails, «Ещё» shows the error text from `push_deliveries.error`; function logs are in Supabase → Edge Functions → push → Logs.
- To check on the iPhone (Life OS opened from the home-screen icon, iOS 16.4+): «Ещё» → «Включить уведомления» → allow; «Тестовое» → a notification within a minute, the status line says «отправлено»; tap it → the app opens. Create a task for today with a time 3–4 minutes ahead → a notification at that time («Срок HH:MM»). Switch «Когда напоминать» to «За 10 мин» and try again. A recurring task with a time: complete it, the next occurrence reminds on its day. Close the app fully before the reminder: it still arrives. «Выключить» → no more notifications on this device.

## Finance slice 2, stage C (2026-12-05)

- **DB** (migration `finance_overview`, functions only, no table change): `finance_period_summary(from, to, account)` → per currency expense, income, adjustments in / out; `finance_period_categories(from, to, kind, account)` → per category sum, operation count and a whole percent (largest remainder: the percents of a currency add up to exactly 100). Half-open range, transfers never count, adjustments only in the summary.
- **Client**: tab «Обзор» first (`/finance`), «Операции» moved to `/finance/operations`. `OverviewPage.tsx` (kind switch, period chips + arrows, view picker shared with «Операции», currency switch, SVG donut, category rows with share bar, comparison with the previous period, category operations sheet, custom period sheet), `period.ts` (ranges, labels, remembered kind), `ViewPicker.tsx` and `OperationList.tsx` (moved out of `OperationsPage.tsx`, now shared). «Счета»: «Создать перевод» (same transaction sheet, starts as a transfer) and «История переводов» (last 200, tap to edit). `TransactionSheet` got a `kind` prop.
- **Checks**: migration dry-run with `overview_check.sql` inside BEGIN/ROLLBACK, then applied; afterwards `overview_check.sql` (week Mon–Sun borders, previous week, day, year borders, shares 34+33+33 and 88+6+6 add up to 100, transfer not counted, adjustments apart, USD apart, account filter) and the extended `rls_check.sql` (B sees nothing, anon cannot call either function) passed on production, no test users left. Period math (`period.ts`) checked with a throwaway script: week from Monday on Mon / Sat / Sun, previous week / month / year, custom range swap and shift.

### Not verified

- The screens were not opened in a browser here (the app needs the owner's sign-in). To check on the phone:
  - «Финансы» opens on «Обзор». Add a couple of expenses in two categories: the donut shows two colors, the percents add up to 100, the total in the middle equals the sum.
  - «Неделя»: the label is Monday – Sunday; arrows move by a week; «Месяц», «Год», «День» likewise; «Период» asks for two dates.
  - Comparison line under the donut («к прошлой неделе» etc.); a category row shows «+N% к прошлому» when it had spending before.
  - Tap a category → its operations of the period; tap one → the usual edit sheet.
  - «Итого ▾» → pick an account: numbers change to that account only; the choice is the same on «Операции».
  - Make a transfer: it changes neither «Расходы» nor «Доходы». Change a balance on «Счета» → «Не учтено (корректировки)» appears with that amount.
  - «Счета» → «Создать перевод» opens the sheet on «Перевод»; «История переводов» lists it.

