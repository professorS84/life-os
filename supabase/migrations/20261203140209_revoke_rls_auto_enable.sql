-- public.rls_auto_enable() is created by the project's "automatic RLS" setting (an event trigger helper).
-- It must not be callable through the API (/rest/v1/rpc/rls_auto_enable). The event trigger keeps working:
-- trigger functions do not need EXECUTE for the roles that run DDL.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
