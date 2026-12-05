# Decisions

One line each. Append, do not rewrite history.

## Frontend
- Router: `HashRouter`. Works on any static host with no rewrites or 404 tricks.
- Vite `base` defaults to `./` (override with `VITE_BASE`). With hash routing the same build runs from any path, so the host is swappable.
- TypeScript pinned to 6.0.x: typescript-eslint does not support TS 7 yet.
- Tailwind v4 with semantic CSS-variable tokens; dark is the default, light and system supported; theme stored in `localStorage` (not yet synced to `user_settings.theme`).
- Font: Onest (variable, Cyrillic) bundled via fontsource. No external font or CDN requests (offline + reachability from Russia).
- No UI kit yet. Modal = native `<dialog>` (`src/ui/Sheet.tsx`). Icons: lucide-react.
- No date library: `Intl` + small helpers in `src/lib/dates.ts`. Dates are `YYYY-MM-DD` strings; "today" is computed in Europe/Moscow (constant `APP_TZ`; wiring to `user_settings.timezone` is on the roadmap).
- Supabase access only in `src/data/*`, enforced by an ESLint `no-restricted-imports` rule.
- Open tasks are loaded as one list and filtered in memory; mutations patch that single cache entry optimistically (`useOptimisticMutation`).
- Row ids for optimistic creates are generated on the client (`crypto.randomUUID()`).
- Offline: app shell precached; Supabase REST GETs cached by the service worker (NetworkFirst, 4 s timeout). Queries use `networkMode: 'offlineFirst'`. No offline writes.
- Query cache is cleared on sign-out.
- App shows a setup hint instead of crashing when built without env vars.
- Habits module has two tabs (tracker, monthly goals); the month is the URL parameter `?m=YYYY-MM-01`, shared by both tabs and kept on reload.
- Habit month chart: CSS bars, no chart library. Accent = productive day, dashed line = productive threshold from `habit_rules`.
- Per-habit percent column is pinned to the right edge of the grid so it stays visible while the days scroll.
- Rules and focus texts (`habit_rules.rules_text`, `focus_text`) are read-only in the UI; a block is hidden when its key is missing or empty.
- Removing a habit from tracking = archive (`archived_on` = today, history kept); hard delete is a separate confirmed action.
- Goal criteria: no target = checkbox (`manual_count` 0/1); target = manual counter; linked habit = read-only count of its done days in the month (SQL).
- "Copy goals from last month" asks for confirmation when the month already has goals, because `copy_monthly_goals` appends.

## Database
- Every table has `user_id uuid default auth.uid()` and one `for all` owner policy for `authenticated`. Join tables carry `user_id` too so the policy is uniform.
- Grants: only `authenticated`. Nothing to `anon`. Nothing to `service_role` yet (add when Edge Functions arrive).
- Foreign keys do not check that the parent row belongs to the same user (single-user app; RLS still hides other users' rows). Revisit before a public release.
- `sort` columns are plain integers; reordering renumbers.
- `tasks.due_time` is wall-clock time in the user's timezone, not a timestamptz.
- Recurrence stored as RRULE text. The next date is computed on the client (`src/lib/recurrence.ts`, minimal engine) and passed to RPC `complete_task`, which logs the completion and moves or closes the task atomically.
- `task_completions.due_date_before` exists so `undo_task_completion` can restore the previous due date.
- Habits: `done = true` always means success, also for `kind = 'avoid'`.
- Habit analytics are SQL functions (`habit_month_days`, `habit_month_totals`, `habit_month_summary`, `habit_year_overview`) over all habits active on each day, not the 12 rows the old sheet used.
- `habit_month_totals` returns `active_days` and `percent` (done / days the habit is active in the month); only logs on active days count, so the percent never exceeds 100. Changing the return type required drop + create (migration `habit_month_totals_percent`).
- A core habit counts for the "productive day" rule when it is done and, if minutes were entered, minutes >= `min_minutes`.
- Day rules (50 %, week targets, rule texts) live in `user_settings.habit_rules` jsonb.
- `month_plans.prev_year_percent` is a manual fallback for "same month last year" until old data is imported.
- Added beyond the brief to fit the seed file: `monthly_goals.description`, `monthly_goals.done_rule`, `goal_criteria.unit`, `sort` on goal tables.
- Months are stored as the first day of the month (`date`, CHECK day = 1).
- Finance: `transactions.amount` is in the source account currency, `to_amount` in the destination currency; balances come from the `account_balances` view.
- `recurring_payments` got `name` and `active` columns.
- Defaults (settings, Inbox, labels, categories) are seeded per user by a trigger on `auth.users` calling `private.seed_user_defaults`.
- `database.types.ts` is a hand-written compact mirror of the schema (CLI was not logged in). Replace with `npm run db:types` output when the CLI is linked.
- The Supabase advisor warns about `public.rls_auto_enable()`. It is created by the project's "automatic RLS" setting, not by our migrations; left untouched.

## Process
- `gh` was not authenticated in the first session, so no GitHub repo was created. Commands are in `docs/SETUP.md`.
- Migrations were applied through the Supabase MCP; file names carry the versions reported by `list_migrations`.
- `public.ping()` is the single function executable by `anon` (owner's explicit request, keep-alive). It is `security invoker`, reads no tables and returns only `now()`.
- `public.rls_auto_enable()` (created by the project's automatic-RLS setting) has EXECUTE revoked from public, anon and authenticated.
- `database.types.ts` is now generated (Supabase MCP `generate_typescript_types` or `npm run db:types`); never edit it by hand. Shorthand helpers `Row/InsertRow/UpdateRow` live in `src/data/rows.ts`.
- Supabase requests have a 15 s timeout (`src/data/client.ts`) so a stalled mobile connection fails instead of loading forever.
- Sign-out clears the TanStack Query cache (`App.tsx`) and the service-worker cache `supabase-rest` (`src/data/auth.ts`, also on any `SIGNED_OUT` event).

## Data import (2026-12-03)
- A habit tick always means success, including "avoid" habits (abstained = tick). All imported habits are `kind = 'positive'`; there is no inversion anywhere.
- Productive day = at least 50 % (`habit_rules.productive_min_percent`) of the habits active that day are done AND every core habit is done. Imported logs have no minutes, and a done core habit without minutes counts. The rule and the current core set are applied retroactively to all history.
- One-off import of the owner's data from a habit-tracker spreadsheet export (xlsx), a YAML seed and Todoist CSV exports: 11 months of habit history (2026-01..2026-11). The previous year's December and weekly goals were not imported. Every habit of the latest month exists from 2026-01-01; habits that did not exist in older months simply have no ticks there; older rows were mapped to the latest habits by meaning.
- Import scripts and SQL with personal data live only in gitignored `private/`; writes went through Supabase MCP `execute_sql` (DO blocks, `user_id` taken from the single row in `auth.users`), no service-role key. Each table was verified by row count and an md5 checksum against the dry run.
- `projects.description` added (Todoist projects carry one). `habit_rules` holds `rules_text` and `focus_text` arrays shown read-only on the habits screen.
- Todoist recurrences mapped to the RRULE subset; ambiguous ones were set to `FREQ=MONTHLY`. Task times are Moscow wall-clock time; reminders are stored but not delivered until push lands (Phase 2).

## JSON export (2026-12-03)
- «Ещё» → «Экспорт» downloads one `life-os-YYYY-MM-DD.json` (`src/data/export.ts`): every user table read through the owner's session in pages of 1000, plus row counts. `push_subscriptions` (device endpoints and push keys), `user_id` and `user_settings.telegram_chat_id` are left out, so the file has no secrets. On phones the file goes through the share sheet ("Save to Files"), elsewhere a normal download.
- Side gutter (2026-12-03): one CSS variable `--gutter` (24px, at least the left/right safe-area inset; 32px from `md`) used by `Page`, the Tasks/Habits tab strips and the full-bleed habit grid (utilities `gutter-x`, `gutter-strip`, `gutter-bleed`). On touch devices (`pointer: coarse`) every input is 16px: iOS zooms the page on focus of a smaller field and an installed PWA stays zoomed, which pushes content to the screen edge.
- Habit start dates (2026-12-03): three habits that have no row in the first months of the tracker spreadsheet got `started_on` = their first sheet month (Осознанность 2026-03-01, Изучение мира 2026-02-01, Общение с близкими 2026-03-01), so their percent no longer counts the empty months.
- Agent instructions live in tool-neutral `AGENTS.md`; `CLAUDE.md` imports it with `@AGENTS.md` and keeps only Claude-specific notes (2026-12-04).
- Supabase CLI v3 targets the local database by default: `db:push` and `db:types` pass `--remote` (the linked project). `--linked` is deprecated (2026-12-04).
- Migration `revoke_rls_auto_enable` revokes only when `public.rls_auto_enable()` exists, so migrations apply on a fresh project created without the "automatic RLS" setting. Content changed after it was applied; the version is unchanged, so the live project is unaffected (2026-12-04).
- Restore (2026-12-04): `scripts/restore.mjs` (`npm run db:restore`) signs in as the owner with the publishable key, never a service-role key, so RLS applies and `user_id` comes from `auth.uid()`. It refuses any target that holds more than the trigger's seed rows, replaces those seed rows (settings updated, Inbox/labels/categories deleted then inserted from the file with their original ids), inserts in foreign-key order in batches of 500 (self-references parents first), checks row counts against the file, and on any error deletes what it wrote.
- Test restore (2026-12-04) ran on a throwaway Supabase project. The test user was inserted straight into `auth.users` + `auth.identities` (Auth rejects `example.com` addresses, and a real domain would get confirmation mail). Migrations were applied as SQL, not via `db push`.
- `account_balances` is read-only for `authenticated` (migration `account_balances_read_only`, 2026-12-05): Supabase default privileges grant new objects in `public` everything to `authenticated`, so revoking only from `public, anon` is not enough for views. `rls_check.sql` asserts it.

## Finance slice 1 (2026-12-05)
- Finance plan agreed with the owner: 3 slices (base, month analytics, recurring payments). Not now: budgets, currency conversion, bank sync, receipts, chart libraries.
- RUB only in slice 1: new accounts are RUB, transfers between currencies are rejected by the trigger (`to_amount = amount`); the schema keeps a currency per account for later.
- Transfers are neither income nor expense: they change balances only and are excluded from day / month totals and category breakdowns.
- Account archive = existing `accounts.hidden` (no new column). Archived accounts leave pickers and the total; their history stays. Delete only works without transactions (FK restrict).
- `initial_balance` = the balance when the account is created; no "as of" date. Operations before that moment are not entered.
- Categories are flat (no `parent_id` in the UI), never hard-deleted, archived instead. A transaction may have no category («Без категории»).
- Integrity in SQL: trigger `private.check_transaction` (currency = account currency, category kind = transaction kind, same-currency transfers). It raises `check_violation`, which PostgREST returns as 400.
- Duplicate protection: the client generates the id once per opened form and inserts with `on conflict do nothing` (`upsert` + `ignoreDuplicates`). Resending creates nothing.
- Mutations are never retried (`QueryClient` `mutations.retry: 0`): a rejected write rolls back once with a toast, no retry loop. Offline, a write waits for the network.
- `useOptimisticMutation` got `invalidate`: extra keys refetched after a write (balances, totals, day totals are SQL-computed and not patched on the client).
- The add-operation sheet has a submit button (exception to "no Save button"): the amount is typed key by key on an in-app keypad, so the iOS keyboard never covers the sheet and a half-typed amount is never written. Account and category sheets keep the write-on-blur pattern.
- Operation date: a calendar date (`date`), defaulting to today in Europe/Moscow (`useToday`), so 00:30 stays on the new day. The date field does not allow future dates.
- Default account in the sheet = account of the most recently created transaction (one small query), else the first active account.
- `finance_check.sql` checks the money arithmetic on made-up data inside BEGIN/ROLLBACK; run it after finance migrations.
- Day header totals come from `finance_day_totals` (SQL); the client only groups rows by day for display.

## Finance slice 1.1a (2026-12-05)
- History import from the old finance app is cancelled; the owner starts from zero.
- Real-balance correction = a transaction of kind `adjustment` with a signed amount (not a rewrite of `initial_balance`): history stays truthful, the correction is visible and deletable, analytics ignore it. The difference is computed in SQL (`set_account_balance`) so a stale client balance cannot write a wrong correction; it is a fixed delta, not a pin (a later back-dated operation still moves the balance).
- `initial_balance` is set only when the account is created; later corrections go through adjustments (the field is read-only in the edit sheet).
- Multi-currency without conversion: currency per account chosen at creation, fixed afterwards (trigger `check_account_currency` refuses a change once the account is used). Totals stay per currency. A transfer between currencies stores both amounts (`amount` in the source currency, `to_amount` in the destination one).
- Minor units follow the currency's ISO decimals from `Intl` (`minorDigits`: RUB 2, JPY 0, KWD 3); unknown codes fall back to 2. The currency list comes from `Intl.supportedValuesOf('currency')` with `Intl.DisplayNames('ru')`, no dependency.
- Delete with history: an account or category used by any transaction or recurring payment cannot be deleted, only archived (the UI counts usage first). Recurring payments count too because `recurring_payments.account_id` cascades on delete.
- The owner's personal category list lives only in the production database (one SQL statement through MCP), never in migrations, seed or the repo.


## Finance stage A (2026-12-05)
- The owner's test finance data (accounts, operations, adjustments, transfers) was deleted from production in one transaction; categories and other modules untouched.
- Operations screen picker «Итого ▾»: «Итого» (every currency on its own line, no conversion), «Итого в XXX» per currency when there are several, then each active account with its balance. The choice is per device (localStorage `finance.view`), like the theme; an archived account or a vanished currency falls back to «Итого».
- One account picked: its operations plus transfers on both sides (−amount leaving, +to_amount arriving); day totals come from `finance_day_totals(from, to, account)` in SQL. A currency picked: rows in that currency or arriving in it; day totals are the SQL rows of that currency.
- `finance_day_totals` now returns expense and income rows only (days with only transfers or adjustments give no row).
- A new operation defaults to the picked account, then the last used one.
- Slice 1.1b: category look = a curated lucide icon key in `categories.icon` (45 icons, `categoryLook.tsx`) and a palette key in `categories.color` (12 CSS tokens `--cat-*`, light and dark); no new columns, no emoji picker. Old emoji values still render.
- Category grid in the add sheet scrolls sideways in up to three rows so the keypad never leaves the screen; tapping the picked category clears it.
- Keypad calculator: only `+` and `−` (no × ÷), `=` folds the sum; each term is parsed as an exact amount, the stored value is the integer sum, which must be positive.
- «Последняя» date chip = date of the last entered operation (by `created_at`, corrections excluded), shown only when older than «Позавчера».

## Push reminders, stage B (2026-12-05)
- Reminders are derived from tasks, not stored per occurrence: every open task with `due_time` reminds at due date + time in `user_settings.timezone` minus `user_settings.reminder_offset_min` (0 / 10 / 30 / 60, chosen in «Ещё»). A recurring task reminds again after it advances, an edited time moves the reminder, a completed task never reminds. No per-task reminder UI yet; rows already in `reminders` (imported absolute moments) are delivered too.
- Pipeline: pg_cron `push-tick` every minute → `private.push_tick()` queues due rows into `push_deliveries` and, if anything is queued, wakes the Edge Function `push` via pg_net → the function claims rows (`private.push_claim`, `for update skip locked`), sends Web Push, reports (`private.push_report`).
- No duplicates: `unique (task_id, fire_at)` makes queueing idempotent (a repeated tick, an imported reminder at the same moment); claiming is at-most-once (a claimed row is never handed out again, no retry of failed sends); the push `Topic` header and the notification `tag` are the delivery id, so a repeated delivery replaces instead of adding.
- Window: a reminder is queued only within 10 minutes after its moment and only if the task existed before it; queued rows older than 30 minutes expire. After an outage old reminders are skipped, not replayed in a burst.
- Secrets in Supabase Vault, nothing set by hand: `push_dispatch_secret` (random, created by the migration, sent by pg_cron as a bearer token), the VAPID pair (created by the function on first use), `push_function_url` (set once per project). The function reads them over the built-in `SUPABASE_DB_URL`, so no Edge Function secrets, no service-role key, nothing in the repo or chat. The public key reaches the client through `GET /functions/v1/push`.
- The function is deployed with `verify_jwt = false` and checks the bearer token itself; GET only returns the public key. Libraries inside the function only (Deno `npm:web-push@3.6.7`, `npm:postgres@3.4.5`); the app has no new dependency.
- Test notification = a `push_deliveries` row of kind `test` inserted by the owner (RLS allows only that insert); it goes through the same cron pipeline, so it arrives within a minute and proves the whole chain. «Ещё» shows the status of the last test (queued / sent / error text).
- The service worker stays generated (vite-plugin-pwa `generateSW`); push and notification-click handlers are a plain file `public/push-handler.js` loaded with `workbox.importScripts`. Every push shows a notification (iOS revokes silent subscriptions).
- iPhone: push works only in the home-screen PWA (iOS 16.4+); the subscribe call is the first await in the tap handler, with the registration and key loaded on screen open. Subscriptions rejected by the push service (404 / 410) are deleted by the server; the screen re-saves a live one.
- `push_deliveries` is not exported (a 60-day send log); `push_subscriptions` stays out of the export as before.
- Telegram as a backup channel: later.

## Finance slice 2 «Обзор», stage C (2026-12-05)
- Two SQL functions do all the arithmetic: `finance_period_summary` (expense, income, adjustments in / out per currency) and `finance_period_categories` (sum, count and whole percent per category). The client only picks the currency and computes the change against the previous period (two numbers).
- Percents are whole numbers by the largest remainder method, so the list always adds up to exactly 100; the donut arcs use the exact amounts. A share under 1% shows as «<1%».
- Periods are half-open `[from, to)` computed on the client: day, week from Monday, month, year, custom (both days included; the arrows move it by its own length). The comparison period is the previous one of the same kind. The period kind is remembered on the device; day / week / month / year reopen on the current one.
- Only expense and income count. Transfers never do; balance adjustments are shown apart as «Не учтено (корректировки)» (+ and − separately), outside the donut and totals.
- One currency at a time, no conversion. The «Итого ▾» choice is the same stored view as on «Операции»; with several currencies the switch sets the view to that currency, «Итого» shows RUB first. «Итого» covers all accounts, including archived ones and ones not counted in the balance total (spending from savings is still spending).
- «Обзор» is the first finance tab (`/finance`); «Операции» moved to `/finance/operations`.
- «Создать перевод» on «Счета» opens the same transaction sheet with kind preset; «История переводов» lists the last 200 transfers (older ones are on «Операции» by month).
- The SVG donut is hand-written (circles with dash arrays), no chart library.

