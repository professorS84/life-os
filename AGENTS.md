# Life OS: guide for coding agents

Instructions for any AI coding agent or human developer working in this repository. Tool-neutral: nothing here depends on a specific assistant.

Personal PWA (tasks, habits, finance, calendar) for one user. Read `HANDOFF.md` for the current state and `docs/ROADMAP.md` for what to build next. `BRIEF.md` is the original spec; `docs/DECISIONS.md` logs every decision (append one line when you make one). To rebuild everything from scratch (new Supabase project, hosting, data restore, backups) follow `docs/RECOVERY.md`.

## Stack

Vite + React 19 + TypeScript (strict) + Tailwind v4, TanStack Query, react-router (HashRouter), vite-plugin-pwa, Supabase (Postgres + Auth + RLS). Hosting: GitHub Pages. npm only. Dev machine is Windows: npm scripts, no bash-only scripts.

## Commands

```
npm install          # dependencies
npm run dev          # local dev server (needs .env.local, see .env.example)
npm run lint         # eslint + prettier --check
npm run build        # tsc -b + vite build
npm run format       # prettier --write
npm run db:push      # apply supabase/migrations to the linked Supabase project (Supabase CLI)
npm run db:types     # regenerate src/data/database.types.ts from the linked project
npm run db:restore   # restore a JSON export into an empty project (docs/RECOVERY.md)
```

**How to verify a change: `npm run lint && npm run build` must be green.** There is no unit test suite; the database has `supabase/tests/rls_check.sql`.

## Rules

- Code, comments, docs: English (the owner-facing docs in `docs/` are Russian). **Every UI string: Russian.** Default timezone Europe/Moscow.
- **No Supabase outside `src/data/*`** (ESLint enforces it). Components call hooks, hooks call repository functions.
- Dates: day facts are `'YYYY-MM-DD'` strings (`ISODate`), use helpers in `src/lib/dates.ts`. "Today" comes from `useToday()` / `todayISO()`, never `new Date()` formatting.
- Money: bigint minor units + currency code. Never floats.
- Aggregations live in SQL (views / RPC functions), not in client loops.
- Add shadcn/Radix primitives only when a real need appears. Existing primitives: `src/ui/*`.
- **The repository is public.** Never commit personal data, keys, passwords, `.env*` files (except `.env.example`) or anything from `private/`. The Supabase URL and publishable key are public by design (RLS protects the data); the service-role / secret key never goes into the repo or the client.
- **Definition of done: `npm run lint && npm run build` are green**, `HANDOFF.md` updated, conventional commit.

## Folders

```
src/
  app/          shell: tab bar / sidebar, nav items
  data/         repositories (the ONLY place that talks to Supabase) + database.types.ts
  features/<module>/   queries.ts (keys + hooks), screens, components
  lib/          dates, recurrence, optimistic mutation helper, toast, theme, env
  ui/           shared primitives: Page/Loading/Empty/ErrorState, Sheet, controls, Toaster
supabase/migrations/   SQL, the source of truth for the schema
supabase/tests/        rls_check.sql
scripts/        Node maintenance scripts (restore.mjs), no extra dependencies
docs/           SETUP, RECOVERY, ROADMAP, DECISIONS, ARCHITECTURE (Russian, for the owner)
private/        gitignored personal seed/import files. Never commit, never copy into the repo.
```

## How to add a module (copy the Tasks slice)

Reference files: `src/data/tasks.ts`, `src/features/tasks/queries.ts`, `TaskData.tsx`, `screens.tsx`, `TaskSheet.tsx`.

1. **Data** `src/data/<module>.ts`: plain async functions, typed with `Row<'table'>`. Wrap every call in `unwrap()` so errors throw. Generate ids on the client (`crypto.randomUUID()`) for rows created optimistically. One function argument (an object) so it plugs into mutations.
2. **Hooks** `src/features/<module>/queries.ts`: export a `<module>Keys` object; `useQuery` per list; every write through `useOptimisticMutation` (`src/lib/optimistic.ts`): patch cache, call repo, roll back + Russian error toast on failure, refetch on settle.
3. **Cache shape**: small active sets (open tasks, projects, habits of a month) = one list query, filter in memory in the screen. Large histories (transactions, completed tasks) = keys that include the range, e.g. `['transactions', from, to]`.
4. **Screens**: wrap in `<Page title>`. Always handle the three states with `Loading`, `ErrorState` (with retry), `Empty`. Share loading logic through a render-prop loader like `TaskData`.
5. **Forms**: detail sheets have no Save button. Each control writes its field through the optimistic update mutation; text fields commit on blur (`TaskSheet.tsx`). One-line creation forms follow `QuickAdd.tsx`.
6. **Styling**: semantic token classes only (`bg-bg`, `bg-surface`, `bg-raised`, `border-line`, `text-fg`, `text-muted`, `text-faint`, `text-accent`, `text-danger`, `text-p1..p4`). No `dark:` variants, no raw hex colors. Mobile first, dense, 15px base.
7. **Route**: add to `src/App.tsx`; nav items are in `src/app/nav.ts`.
8. **Export / restore**: a new user table must be added to `EXPORT_TABLES` in `src/data/export.ts` and to `TABLES` in `scripts/restore.mjs` (in foreign-key order).

## Database changes

- New file `supabase/migrations/<UTC timestamp>_<name>.sql`. Apply with `npm run db:push` (Supabase CLI, after `npx supabase link`). If your tooling applies migrations another way (a Supabase MCP / connector, the dashboard SQL editor), rename the file afterwards so its timestamp equals the version recorded in `supabase_migrations.schema_migrations`, otherwise `db push` will try to apply it again.
- Migrations must apply cleanly on a brand-new empty Supabase project (that is how the app is recovered). Do not depend on objects created by dashboard settings without an existence check.
- Every table: `id uuid`, `user_id uuid default auth.uid()`, `created_at`, `updated_at`, indexes on FKs and date columns, CHECK constraints. End the migration with the same `do $$ ... $$` block as existing migrations: enable RLS, owner policy, `revoke ... from public, anon`, `grant ... to authenticated`, `updated_at` trigger.
- **Never grant anything to `anon`** (sole documented exception: `public.ping()` for the keep-alive workflow). Views: `with (security_invoker = true)` + `grant select ... to authenticated`. Functions: `security invoker`, `set search_path = ''`, fully qualified names, `revoke all ... from public, anon`, `grant execute ... to authenticated`. `security definer` only inside the `private` schema.
- After a schema change update `src/data/database.types.ts` (`npm run db:types`, never by hand) and run `supabase/tests/rls_check.sql` (extend it for new tables).
