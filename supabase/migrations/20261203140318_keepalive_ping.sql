-- Keep-alive endpoint: a trivial RPC that the keepalive GitHub workflow calls through the API.
-- Reads nothing from user tables, returns only the server time, so exposing it to anon leaks nothing.
create function public.ping() returns timestamptz
language sql stable security invoker set search_path = '' as $$
  select now()
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
