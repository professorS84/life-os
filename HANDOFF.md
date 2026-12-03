# Handoff

Updated: 2026-12-03, after the post-deploy fixes (see "Post-deploy fixes"). Original build: 2026-11-16 (milestones M1 to M6).

## State

- `npm run lint && npm run build`: green.
- Supabase project `life-os` (ref `pqhadixylpcyuftnnczg`, eu-central-1): 5 migrations applied, versions equal to the file names in `supabase/migrations/`. `supabase/tests/rls_check.sql` passed. No users exist yet.
- Git: `main`, remote `origin` = public GitHub repo `professorS84/life-os` (Pages deploy). Nothing from `private/` or `.env*` is tracked (`.env.example` only).
- Supabase: 7 migrations applied (last: `20261203140318_keepalive_ping`).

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

- `src/data/database.types.ts` is generated (MCP `generate_typescript_types`). Regenerate after every migration; helpers are in `src/data/rows.ts`.
- Timezone is the constant `APP_TZ`; `user_settings` is seeded but not read by the UI yet.
- Recurrence engine covers presets only (daily, weekdays, weekly, monthly, yearly, INTERVAL, BYDAY).
- Subtasks, section/project rename and delete, label management: schema ready, no UI.
- Security advisor: only `auth_leaked_password_protection` remains. It is an Auth dashboard setting (Authentication → Sign In / Providers → password security); the leaked-password check may require a paid plan. Not changed.

## Owner must do (details in `docs/SETUP.md`)

1. Create his user in the Supabase dashboard and disable public signups.
2. `gh auth login`, create the private repo, add two Actions secrets, enable Pages.

## Next step

Follow `docs/ROADMAP.md`. Suggested order: smoke-test signed-in screens → import scripts (Opus) → habits UI (Sonnet) → finance UI (Sonnet).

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

