-- BriefReady cloud storage (Supabase / PostgreSQL)
-- Run once in the Supabase SQL editor. Accounts use Supabase Auth (auth.users).
--
-- Design: one row per project. The project document (request, analysis, evidence offsets,
-- findings, scope dimensions, questions, client answers, brief, decision history, project
-- history) is stored as JSONB and written atomically, so a save can never leave a project
-- half-updated. Searchable metadata lives in real columns.

create table if not exists public.projects (
  user_id      uuid        not null references auth.users(id) on delete cascade,
  id           text        not null check (char_length(id) between 6 and 64),
  name         text        not null check (char_length(name) between 1 and 80),
  project_type text        not null check (project_type in ('website','ecommerce','mobile_app','logo_branding','other')),
  data         jsonb       not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, id),
  -- the document must describe the same project as its row
  constraint data_matches_row check (data->>'id' = id)
);

create index if not exists projects_user_updated_idx on public.projects (user_id, updated_at desc);

-- Row-level security: a user can only ever see and change their own projects.
alter table public.projects enable row level security;

-- Only signed-in users may touch the table at all; row-level security below then limits each to their own rows.
revoke all on public.projects from anon;
grant select, insert, update, delete on public.projects to authenticated;

drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own" on public.projects for select using (auth.uid() = user_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own" on public.projects for insert with check (auth.uid() = user_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own" on public.projects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own" on public.projects for delete using (auth.uid() = user_id);

-- Keep updated_at honest on the server too.
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := greatest(coalesce(new.updated_at, now()), coalesce(old.updated_at, '-infinity'::timestamptz));
  return new;
end $$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();
