# Handoff

Updated: 2026-11-16, after the first session (milestones M1 to M6).

## State

- `npm run lint && npm run build`: green.
- Supabase project `life-os` (ref `pqhadixylpcyuftnnczg`, eu-central-1): 5 migrations applied, versions equal to the file names in `supabase/migrations/`. `supabase/tests/rls_check.sql` passed. No users exist yet.
- Git: local repo on `main`, no remote (`gh` was not logged in).

## Done

- **M1** Scaffold: Vite/React/TS/Tailwind v4, ESLint + Prettier, PWA (manifest, icons, offline shell, cached reads), HashRouter, shell with bottom tabs / sidebar, dark/light/system theme, env handling, Pages workflow.
- **M2** Docs: `CLAUDE.md`, `docs/DECISIONS.md`, `docs/SETUP.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md` (Russian, for the owner).
- **M3** Database: all modules (core, tasks, habits, finance, calendar), per-user default seed via trigger, RPC functions, RLS test, types.
- **M4** Auth: login screen, session guard, sign-out (Ещё tab).
- **M5** Tasks reference slice: Today (overdue + "Перенести на сегодня"), Inbox with sections, Upcoming (week strip), projects list and project view, quick add (`p1`..`p4` suffix), task sheet (priority, date chips, date/time, recurrence presets, labels, project/section, delete), complete with undo, recurring tasks advance.
- **M6** Habits month grid: toggle cells, day % row with productive-day highlight, month KPIs, add habit.

## Not verified

- **No screen was run in a browser.** The preview browser refused to open localhost in the first session, and there is no user account yet (creating one was left to the owner). The UI is linted, type-checked and built only. First thing next session: `npm run dev`, sign in, click through Tasks and Habits, fix what breaks.
- The Pages workflow has not run (no remote).
- PWA install and offline behaviour were not tested on a phone.

## Known gaps

- `src/data/database.types.ts` is hand-written (see DECISIONS). Regenerate with `npm run db:types` when the CLI is linked.
- Timezone is the constant `APP_TZ`; `user_settings` is seeded but not read by the UI yet.
- Recurrence engine covers presets only (daily, weekdays, weekly, monthly, yearly, INTERVAL, BYDAY).
- Subtasks, section/project rename and delete, label management: schema ready, no UI.
- Security advisor warning about `public.rls_auto_enable()` comes from a project setting, not from our SQL.

## Owner must do (details in `docs/SETUP.md`)

1. Create his user in the Supabase dashboard and disable public signups.
2. `gh auth login`, create the private repo, add two Actions secrets, enable Pages.

## Next step

Follow `docs/ROADMAP.md`. Suggested order: smoke-test signed-in screens → import scripts (Opus) → habits UI (Sonnet) → finance UI (Sonnet).

## Keep-alive (Supabase Free pause)

- `public.ping()` (migration `20261203140318_keepalive_ping.sql`) and `.github/workflows/keepalive.yml` (cron every 3 days at 06:17 UTC + manual `workflow_dispatch`) call `POST /rest/v1/rpc/ping` with the publishable key from the secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **TODO ~2 days after the push: open GitHub → Actions → "Supabase keep-alive" and confirm a run happened and is green.** If no run appeared, start one with "Run workflow" and read the log.
- **GitHub disables scheduled workflows in a public repository after 60 days without repository activity** (commits, issues, PRs). Then the cron stops silently and the project can pause. Fix: push any commit or re-enable the workflow in the Actions tab. Worth a calendar reminder around day 50.

