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
