-- account_balances is a read-only view: `authenticated` gets SELECT only.
-- Supabase's default privileges give new objects in `public` all privileges for `authenticated`;
-- the finance migration revoked them from `public, anon` only, so a fresh project kept
-- INSERT/UPDATE/DELETE on the view (found by the test restore, docs/RECOVERY.md).
-- REVOKE of a privilege that is not held is a no-op, so this is idempotent and changes nothing
-- on a project that already has SELECT only.
revoke insert, update, delete on public.account_balances from authenticated;
