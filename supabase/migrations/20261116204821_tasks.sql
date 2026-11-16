-- Tasks module (Todoist replacement).

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.projects (id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  color text,
  icon text,
  sort integer not null default 0,
  archived boolean not null default false,
  is_inbox boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_user_id_idx on public.projects (user_id);
create index projects_parent_id_idx on public.projects (parent_id);
create unique index projects_one_inbox_idx on public.projects (user_id) where is_inbox;

-- Sections work in every project, including the Inbox.
create table public.sections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sections_user_id_idx on public.sections (user_id);
create index sections_project_id_idx on public.sections (project_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  section_id uuid references public.sections (id) on delete set null,
  parent_task_id uuid references public.tasks (id) on delete cascade,
  title text not null check (length(title) between 1 and 500),
  description text not null default '',
  priority smallint not null default 4 check (priority between 1 and 4), -- 1 = highest
  due_date date,
  due_time time, -- wall-clock time in the user's timezone (user_settings.timezone)
  duration_min integer check (duration_min > 0),
  recurrence text, -- RFC 5545 RRULE body, e.g. FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TH
  completed_at timestamptz,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_time_needs_date check (due_time is null or due_date is not null),
  constraint tasks_recurrence_needs_date check (recurrence is null or due_date is not null)
);
create index tasks_user_id_idx on public.tasks (user_id);
create index tasks_project_id_idx on public.tasks (project_id);
create index tasks_section_id_idx on public.tasks (section_id);
create index tasks_parent_task_id_idx on public.tasks (parent_task_id);
create index tasks_open_due_idx on public.tasks (user_id, due_date) where completed_at is null;
create index tasks_completed_idx on public.tasks (user_id, completed_at) where completed_at is not null;

create table public.labels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.task_labels (
  task_id uuid not null references public.tasks (id) on delete cascade,
  label_id uuid not null references public.labels (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (task_id, label_id)
);
create index task_labels_label_id_idx on public.task_labels (label_id);
create index task_labels_user_id_idx on public.task_labels (user_id);

-- One row per completion: history for recurring tasks and the completed-tasks report.
create table public.task_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  completed_at timestamptz not null default now(),
  due_date_before date, -- due date at the moment of completion; lets undo restore it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index task_completions_task_id_idx on public.task_completions (task_id);
create index task_completions_user_time_idx on public.task_completions (user_id, completed_at desc);

create table public.saved_filters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 100),
  query jsonb not null default '{}',
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_filters_user_id_idx on public.saved_filters (user_id);

do $$
declare t text;
begin
  foreach t in array array['projects', 'sections', 'tasks', 'labels', 'task_labels', 'task_completions', 'saved_filters'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_owner', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
  end loop;
end $$;

-- Completes a task atomically. The client computes the next occurrence (recurrence engine lives in
-- src/lib/recurrence.ts) and passes it as p_next_due; a recurring task then moves forward instead of closing.
-- SECURITY INVOKER: RLS applies, so a user can only touch their own rows.
create function public.complete_task(p_task_id uuid, p_next_due date default null) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_task public.tasks;
  v_completion_id uuid;
begin
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found then
    raise exception 'task % not found', p_task_id;
  end if;
  insert into public.task_completions (task_id, due_date_before)
  values (p_task_id, v_task.due_date)
  returning id into v_completion_id;
  if v_task.recurrence is not null and p_next_due is not null then
    update public.tasks set due_date = p_next_due where id = p_task_id;
  else
    update public.tasks set completed_at = now() where id = p_task_id;
  end if;
  return v_completion_id;
end $$;

-- Undo for complete_task: removes the completion row and restores the previous state.
create function public.undo_task_completion(p_completion_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_task_id uuid;
  v_due date;
begin
  delete from public.task_completions where id = p_completion_id
  returning task_id, due_date_before into v_task_id, v_due;
  if v_task_id is null then
    raise exception 'completion % not found', p_completion_id;
  end if;
  update public.tasks set completed_at = null, due_date = v_due where id = v_task_id;
end $$;

revoke all on function public.complete_task(uuid, date) from public, anon;
revoke all on function public.undo_task_completion(uuid) from public, anon;
grant execute on function public.complete_task(uuid, date) to authenticated;
grant execute on function public.undo_task_completion(uuid) to authenticated;
