-- Free-text project description (Todoist import carries one per project). RLS, grants and trigger are unchanged: same table.
alter table public.projects
  add column description text not null default '' check (length(description) <= 5000);
