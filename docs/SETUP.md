# Setup (manual steps for Murad)

The Supabase project `life-os` already exists and all migrations are applied. Steps 1 to 3 are what is left before first use.

## 1. Create your user and close signups (Supabase dashboard)

1. Authentication → Users → **Add user** → email + password, tick "Auto confirm user". Your Inbox, labels and finance categories are created automatically.
2. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up". Leave the Email provider on.

## 2. Run locally

```
npm install
npm run dev
```

`.env.local` is already filled in (see `.env.example` for the two variables). Open the printed address and sign in.

## 3. Publish to GitHub Pages

```
gh auth login
gh repo create life-os --private --source . --push
```

Then on GitHub:

- Settings → Secrets and variables → Actions → add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (same values as `.env.local`).
- Settings → Pages → Source: **GitHub Actions**.

Pages for a **private** repo needs GitHub Pro (free in the Student Developer Pack). Without Pro, make the repo public: `private/` and `.env.local` are gitignored, and the publishable key is safe to expose because every table is protected by RLS.

Every push to `main` builds and deploys. On the phone open the Pages address and choose "Add to Home Screen".

## Database changes later

Agents apply migrations through the Supabase MCP. To do it by hand:

```
npx supabase login
npx supabase link --project-ref pqhadixylpcyuftnnczg
npm run db:push
npm run db:types
```

Or paste a migration file into the dashboard SQL editor. To check data isolation, run `supabase/tests/rls_check.sql` in the SQL editor: it must finish without an error.

## New Supabase project from scratch

Create the project, apply all files in `supabase/migrations/` in order, put its URL and publishable key into `.env.local` and the GitHub secrets, then repeat step 1.
