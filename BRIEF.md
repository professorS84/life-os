# BRIEF — Personal "life OS" PWA: foundation

Owner: Murad (student, based in Russia). Single user for now. Replaces three tools he uses today: Todoist (tasks), a Google-Sheets habit tracker, a mobile finance app. Goal: one place, less background stress. Not commercial, no compliance work needed, but keep schema multi-user-ready (`user_id` + RLS) in case it is ever released.

Primary device: phone (home-screen PWA). Secondary: Windows laptop. Must sync across both.

## Rules for this session (read first)

- Usage limit is small and the session ends soon. After you, cheaper models continue (Opus 5.5 for hard tasks, Sonnet 5.5 for simple ones). Your job: decisions that are expensive to change later + one clean reference pattern for others to copy. NOT exhaustive UI, long explanations or extra tests.
- Work through milestones M1 to M6 in order. Commit after each (conventional commits). After each milestone update `HANDOFF.md`. If you are close to the limit, stop at a milestone boundary with a green build.
- Do not ask questions. Decide, and log each decision as one line in `docs/DECISIONS.md`.
- Keep chat output terse. Do not re-read or re-summarise large files. Do not look at screenshots (none are provided; everything needed is below and in the seed file).
- Code, comments, docs: English. UI strings: Russian. Default timezone Europe/Moscow.
- Windows dev machine: no bash-only scripts, use npm scripts. Package manager: npm.

## Fixed stack (do not re-debate)

- Vite + React + TypeScript (strict) + Tailwind CSS (current stable). shadcn/ui or Radix primitives only on demand, not wholesale.
- TanStack Query for server state. Router must work on static hosting without server rewrites (HashRouter or 404 fallback, your call).
- Backend: Supabase hosted (Postgres + Auth + RLS; later Edge Functions + pg_cron for reminders). No custom server. No Docker / local Supabase stack: migrations are plain SQL files in `supabase/migrations/`, applied with `npx supabase db push` after `supabase link` (or pasted in the SQL editor).
- Hosting: static build to GitHub Pages via GitHub Actions. Reason: vercel.app is intermittently unreachable from Russia (reported Sept 2026), Supabase is reachable. Keep the base URL configurable so the host is swappable.
- All data access goes through `src/data/*` repository modules. No Supabase calls inside components. This keeps the backend swappable and a future offline write-queue possible.
- PWA via vite-plugin-pwa: installable, offline app shell, cached reads. Offline write queue is out of scope now.
- Auth: Supabase email + password, single user. Public signups DISABLED (document the toggle). Every table has RLS `user_id = auth.uid()`.
- Design: dark-first (light supported), mobile-first with bottom tab bar (Задачи / Привычки / Финансы / Календарь / Ещё), sidebar on desktop. Calm, dense, readable, Todoist-like for tasks. Avoid generic template look, do not over-polish.
- Git: `git init`, commit. If `gh` is authenticated, create a PRIVATE repo `life-os` and push; otherwise put the commands in SETUP.md and move on. `private/` is gitignored (holds personal seed/import files).

## Schema: design ALL modules now (SQL only), build UI only as listed in milestones

General: uuid PKs, `user_id`, `created_at`, `updated_at` (trigger), indexes on FKs and date columns, RLS policies, CHECK constraints. Money = bigint minor units + currency code, never floats. Day-based facts use `date`, moments use `timestamptz`.

### 1. Tasks (Todoist replacement: unlimited projects, sections, notifications later)
- `projects` (name, color, icon, sort, archived, is_inbox, parent_id nullable)
- `sections` (project_id, name, sort). Note: his Inbox alone has ~20 sections, so sections must work in the Inbox project too.
- `tasks` (title, description, project_id, section_id nullable, parent_task_id nullable, priority 1..4, due_date, due_time nullable, duration_min nullable, recurrence rrule text nullable, completed_at, sort)
- `labels` (name, color), `task_labels`
- `task_completions` (task_id, completed_at): history for recurring tasks and for the completed-tasks report
- `saved_filters` (name, query jsonb)
- Behaviours: Inbox, Today (overdue first + "reschedule overdue"), Upcoming (week strip), project view with sections, labels, completing a recurring task advances the due date and logs a completion. Priority colours: p1 red, p2 orange, p3 blue, p4 none.

### 2. Habits (replaces his Google Sheet; full structure in `private/SEED_habits_goals.yaml`)
How the sheet works (this must all be supported):
- Monthly sheet: rows = habits (19), columns = days of month, checkboxes; weeks banded by colour; bottom rows: per-day completion %, filled / unfilled counts; area chart of completed per day; per-habit monthly total column; header KPIs (habit count, completed count, month progress bar and %); comparison with the same month last year; free-text notes block; "top 3 tasks of the month"; monthly goals checklist with criteria.
- Overview: bar chart of monthly % over the year plus per-month KPI cards.
- Yearly goals: 8 categories, each goal = title + done checkbox + daily / weekly / monthly habit text.
- Rules: a day is "productive" at >= 50% of habits AND the core habits (with minimum minutes) included; weekly target 3 strong / 2 medium / 2 minimal days; warn on two weak days in a row.
- The sheet's analytics seem to cover only 12 of the 19 rows. Do NOT replicate that: compute over all habits active on that date.
Tables: `habits` (name, emoji, kind positive|avoid, is_core, min_minutes, sort, started_on, archived_on), `habit_logs` (habit_id, log_date, done, minutes nullable, note; unique habit_id+log_date), `month_plans` (month, key_tasks jsonb, notes), `annual_goals` (year, category, title, done, daily_habit, weekly_habit, monthly_habit), `monthly_goals` (month, title, emoji, focus, done), `goal_criteria` (monthly_goal_id, text, target_count nullable, habit_id nullable, manual_count).
Aggregations (day %, month %, per-habit totals, same-month-last-year) as SQL views or RPC functions, not client loops. Monthly goals must be copyable from the previous month.

### 3. Finance (manual entry only, no bank APIs)
- `accounts` (name, type cash|card|bank|wallet|crypto|savings, currency, icon, color, initial_balance, hidden, include_in_total, sort). Balances are computed (view), not stored.
- `categories` (kind expense|income, name, icon, color, parent_id nullable, sort, archived). Seed expense: Здоровье, Досуг, Дом, Кафе, Образование, Подарки, Продукты. Seed income: Заработок, Подарок.
- `tags`, `transaction_tags`
- `transactions` (kind expense|income|transfer, amount, currency, account_id, to_account_id + to_amount for transfers, category_id, occurred_on, comment, photo_path nullable)
- `recurring_payments` (template fields, rrule, next_run_on, remind)
- UI spec for later models: home with Расходы/Доходы tabs; period switch День/Неделя/Месяц/Год/Период; donut by category; account picker with "Итого" and a hide-balance toggle; add-operation sheet (amount with calculator, account, category grid, date chips today/yesterday/day-before + calendar, tags, comment, photo); accounts screen with transfers and transfer history; charts; categories; recurring payments; reminders.

### 4. Calendar
- `events` (title, description, starts_at, ends_at, all_day, color, important, recurrence rrule, linked_task_id nullable). Calendar later shows events + tasks with due dates; month / week / day views; tap to add; "important" marker.

### 5. Cross-cutting
- `user_settings` (timezone, week_start, theme, default_currency, hide_balances, telegram_chat_id nullable)
- `reminders` (entity_type, entity_id, remind_at, channel, sent_at): generic, used by tasks, events, recurring payments
- `push_subscriptions` (endpoint, keys, device_label)
- Reminder delivery is Phase 2 (pg_cron + Edge Function + Web Push). Schema only now.

Read `private/SEED_habits_goals.yaml` once to validate that the habits schema can hold all of it. Do not transcribe it.

## Milestones

- **M1 Scaffold**: Vite/React/TS/Tailwind, ESLint + Prettier minimal, PWA, router, app shell with tabs/sidebar and theme, env handling, GitHub Actions Pages workflow. `npm run lint && npm run build` pass. Commit.
- **M2 Docs for the next models**: `CLAUDE.md` (stack, folder structure, how to add a module, data-layer and UI patterns, Russian UI strings rule, definition of done = lint + build), `docs/DECISIONS.md`, `docs/SETUP.md` (max one page: manual steps for Murad: create Supabase project, env vars, `link` + `db push`, disable signups, create his user, Pages secrets, private repo + Pages note: GitHub Pro from the Student Pack, or a public repo with `private/` ignored), `HANDOFF.md`, `docs/ROADMAP.md`. ROADMAP = remaining work split into Opus-level vs Sonnet-level tasks, each with acceptance criteria. Suggested split: Opus = reminders delivery (pg_cron + Edge Function + Web Push), recurrence engine, import scripts (Todoist CSV, Google Sheets xlsx, seed from the YAML), habit analytics SQL, offline write queue. Sonnet = finance UI, calendar views, habits UI polish, charts, settings, JSON export/backup, empty/error states.
- **M3 Database**: migrations for all modules, seed of defaults only (inbox project, labels идея / ожидание / deepwork / быстро / компьютер / телефон, finance categories). Types. RLS check documented (a short SQL test or a manual script).
- **M4 Auth**: login screen, session guard, sign-out.
- **M5 Reference slice = Tasks**: data layer + hooks + screens: Inbox with sections, Today, Upcoming, project view, quick-add, task detail sheet (priority, labels, date/time, recurrence), complete with undo. This is the pattern other modules will copy: query keys, optimistic updates, forms, loading/empty/error states.
- **M6 only if budget remains**: Habits month grid (read, toggle checkbox, day % row, month KPIs).

Out of scope now: finance UI, calendar UI, charts, notifications, offline writes, import scripts.

## Done = 

`npm run lint && npm run build` green; migrations apply cleanly on a fresh Supabase project; `HANDOFF.md` accurate. Final chat message: max 10 lines (what is done, what Murad must do manually, next step).
