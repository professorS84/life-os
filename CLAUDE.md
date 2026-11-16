# Life OS: guide for coding agents

Personal PWA (tasks, habits, finance, calendar) for one user. Read `HANDOFF.md` for current state and `docs/ROADMAP.md` for what to build next. `BRIEF.md` is the original spec; `docs/DECISIONS.md` logs every decision (append one line when you make one).

## Stack

Vite + React 19 + TypeScript (strict) + Tailwind v4, TanStack Query, react-router (HashRouter), vite-plugin-pwa, Supabase (Postgres + Auth + RLS). Hosting: GitHub Pages. npm only. Dev machine is Windows: npm scripts, no bash-only scripts.

## Rules

- Code, comments, docs: English. **Every UI string: Russian.** Default timezone Europe/Moscow.
- **No Supabase outside `src/data/*`** (ESLint enforces it). Components call hooks, hooks call repository functions.
- Dates: day facts are `'YYYY-MM-DD'` strings (`ISODate`), use helpers in `src/lib/dates.ts`. "Today" comes from `useToday()` / `todayISO()`, never `new Date()` formatting.
- Money: bigint minor units + currency code. Never floats.
- Aggregations live in SQL (views / RPC functions), not in client loops.
- Add shadcn/Radix primitives only when a real need appears. Existing primitives: `src/ui/*`.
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
docs/           SETUP, ROADMAP, DECISIONS, ARCHITECTURE (Russian, for the owner)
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

## Database changes

- New file `supabase/migrations/<UTC timestamp>_<name>.sql`. With the Supabase MCP: `apply_migration`, then rename the file so its timestamp equals the version from `list_migrations`. Without MCP: `npm run db:push`.
- Every table: `id uuid`, `user_id uuid default auth.uid()`, `created_at`, `updated_at`, indexes on FKs and date columns, CHECK constraints. End the migration with the same `do $$ ... $$` block as existing migrations: enable RLS, owner policy, `revoke ... from public, anon`, `grant ... to authenticated`, `updated_at` trigger.
- **Never grant anything to `anon`.** Views: `with (security_invoker = true)` + `grant select ... to authenticated`. Functions: `security invoker`, `set search_path = ''`, fully qualified names, `revoke all ... from public, anon`, `grant execute ... to authenticated`. `security definer` only inside the `private` schema.
- After a schema change update `src/data/database.types.ts` and run `supabase/tests/rls_check.sql` (extend it for new tables).
