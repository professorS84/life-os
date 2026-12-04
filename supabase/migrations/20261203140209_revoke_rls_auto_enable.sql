-- public.rls_auto_enable() is created by the project's "automatic RLS" setting (an event trigger helper).
-- It must not be callable through the API (/rest/v1/rpc/rls_auto_enable). The event trigger keeps working:
-- trigger functions do not need EXECUTE for the roles that run DDL.
-- A fresh project created without that setting has no such function, so the revoke is conditional:
-- the migration must apply cleanly on any new project (docs/RECOVERY.md).
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;
