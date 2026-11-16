-- Default data for every new user: settings row, Inbox project, labels, finance categories.
-- Runs automatically when a user is created in auth.users. Lives in `private` (not exposed by the API).
-- SECURITY DEFINER is required: at signup there is no session yet, so RLS would block the inserts.

create function private.seed_user_defaults(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_settings (user_id) values (p_user_id) on conflict do nothing;
  if not found then
    return; -- already seeded
  end if;

  insert into public.projects (user_id, name, is_inbox, sort) values (p_user_id, 'Входящие', true, -1);

  insert into public.labels (user_id, name)
  select p_user_id, n from unnest(array['идея', 'ожидание', 'deepwork', 'быстро', 'компьютер', 'телефон']) n;

  insert into public.categories (user_id, kind, name, sort)
  select p_user_id, 'expense', n, ord::integer
  from unnest(array['Здоровье', 'Досуг', 'Дом', 'Кафе', 'Образование', 'Подарки', 'Продукты']) with ordinality as x (n, ord);

  insert into public.categories (user_id, kind, name, sort)
  select p_user_id, 'income', n, ord::integer
  from unnest(array['Заработок', 'Подарок']) with ordinality as x (n, ord);
end $$;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.seed_user_defaults(new.id);
  return new;
end $$;

revoke all on function private.seed_user_defaults(uuid) from public, anon, authenticated;
revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

-- Backfill users that already exist.
select private.seed_user_defaults(id) from auth.users;
