-- MarryMoLu initial schema
-- Conventions (see ARCHITECTURE.md):
--   tables  <feature>_<function>   | id bigint identity (internal, FK only)
--   external_id uuid (client-facing) | created_at / updated_at / created_by on every table

-- ============ Enums ============
create type core_member_role_enum   as enum ('owner', 'editor', 'viewer');
create type todo_task_status_enum   as enum ('todo', 'in_progress', 'done');
create type seating_side_enum       as enum ('bride', 'groom', 'both');
create type seating_rsvp_enum       as enum ('pending', 'attending', 'declined');
create type seating_constraint_enum as enum ('together', 'apart');
create type sheets_direction_enum   as enum ('import', 'export');

-- ============ Shared trigger ============
create or replace function core_set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ============ core ============
create table core_profiles (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  auth_user_id  uuid not null unique references auth.users(id) on delete cascade,
  username      text not null unique check (username ~ '^[a-z0-9_.]{3,30}$'),
  email         text not null,
  display_name  text,
  avatar_url    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table core_projects (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  name          text not null,
  couple_names  text,
  wedding_date  date,
  venue         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table core_project_members (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  user_id       bigint not null references core_profiles(id) on delete cascade,
  role          core_member_role_enum not null default 'viewer',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  unique (project_id, user_id)
);

create table core_project_invites (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  email         text not null,
  role          core_member_role_enum not null default 'viewer',
  token         uuid not null unique default gen_random_uuid(),
  expires_at    timestamptz not null default now() + interval '14 days',
  accepted_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

-- ============ todo ============
create table todo_tasks (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  title         text not null,
  notes         text,
  due_date      date,
  status        todo_task_status_enum not null default 'todo',
  assignee_id   bigint references core_profiles(id) on delete set null,
  sheet_row_ref text,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table todo_tags (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  name          text not null,
  color         text not null default 'rose',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  unique (project_id, name)
);

create table todo_task_tags (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  task_id       bigint not null references todo_tasks(id) on delete cascade,
  tag_id        bigint not null references todo_tags(id) on delete cascade,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  unique (task_id, tag_id)
);

-- ============ seating ============
create table seating_guests (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  name          text not null,
  side          seating_side_enum not null default 'both',
  relationship  text,
  group_label   text,
  dietary       text,
  rsvp_status   seating_rsvp_enum not null default 'pending',
  plus_one_of   bigint references seating_guests(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table seating_tables (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  name          text not null,
  capacity      integer not null default 10 check (capacity > 0),
  shape         text not null default 'round',
  pos_x         real not null default 0,
  pos_y         real not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table seating_assignments (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  guest_id      bigint not null unique references seating_guests(id) on delete cascade,
  table_id      bigint not null references seating_tables(id) on delete cascade,
  seat_no       integer,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table seating_guest_constraints (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  guest_a_id    bigint not null references seating_guests(id) on delete cascade,
  guest_b_id    bigint not null references seating_guests(id) on delete cascade,
  type          seating_constraint_enum not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  check (guest_a_id <> guest_b_id)
);

-- ============ volunteer ============
create table volunteer_members (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  name          text not null,
  phone         text,
  role          text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table volunteer_shifts (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  member_id     bigint not null references volunteer_members(id) on delete cascade,
  duty          text not null,
  start_at      timestamptz,
  end_at        timestamptz,
  location      text,
  is_checked_in boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

-- ============ photoshoot ============
create table photoshoot_locations (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  name          text not null,
  address       text,
  lat           double precision,
  lng           double precision,
  maps_url      text,
  time_slot     text,
  has_permit    boolean not null default false,
  notes         text,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create table photoshoot_location_photos (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  location_id   bigint not null references photoshoot_locations(id) on delete cascade,
  storage_path  text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

-- ============ sheets ============
create table sheets_links (
  id             bigint generated always as identity primary key,
  external_id    uuid not null unique default gen_random_uuid(),
  project_id     bigint not null unique references core_projects(id) on delete cascade,
  spreadsheet_id text not null,
  tab_name       text not null default 'Timeline',
  column_map     jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid default auth.uid()
);

create table sheets_sync_logs (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  direction     sheets_direction_enum not null,
  status        text not null,
  message       text,
  synced_at     timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

-- ============ Indexes ============
create index idx_core_project_members_user_id on core_project_members(user_id);
create index idx_todo_tasks_project_id_due_date on todo_tasks(project_id, due_date);
create index idx_seating_guests_project_id on seating_guests(project_id);
create index idx_seating_assignments_table_id on seating_assignments(table_id);
create index idx_volunteer_shifts_project_id_start_at on volunteer_shifts(project_id, start_at);
create index idx_photoshoot_locations_project_id on photoshoot_locations(project_id);

-- ============ Access helpers ============
create or replace function core_current_profile_id() returns bigint
language sql stable security definer set search_path = public as $$
  select id from core_profiles where auth_user_id = auth.uid()
$$;

create or replace function core_is_member(p_project_id bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from core_project_members
    where project_id = p_project_id and user_id = core_current_profile_id()
  )
$$;

create or replace function core_can_edit(p_project_id bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from core_project_members
    where project_id = p_project_id and user_id = core_current_profile_id()
      and role in ('owner', 'editor')
  )
$$;

create or replace function core_is_owner(p_project_id bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from core_project_members
    where project_id = p_project_id and user_id = core_current_profile_id()
      and role = 'owner'
  )
$$;

-- Creator of a project automatically becomes its owner.
create or replace function core_add_project_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into core_project_members (project_id, user_id, role)
  values (new.id, core_current_profile_id(), 'owner');
  return new;
end $$;

create trigger trg_core_projects_add_owner
  after insert on core_projects
  for each row execute function core_add_project_owner();

-- Resolve username -> email for password login (callable before sign-in).
create or replace function core_email_for_username(p_username text) returns text
language sql stable security definer set search_path = public as $$
  select email from core_profiles where username = lower(p_username)
$$;
grant execute on function core_email_for_username(text) to anon, authenticated;

-- ============ updated_at triggers + RLS for every table ============
do $$
declare t text;
begin
  foreach t in array array[
    'core_profiles','core_projects','core_project_members','core_project_invites',
    'todo_tasks','todo_tags','todo_task_tags',
    'seating_guests','seating_tables','seating_assignments','seating_guest_constraints',
    'volunteer_members','volunteer_shifts',
    'photoshoot_locations','photoshoot_location_photos',
    'sheets_links','sheets_sync_logs'
  ] loop
    execute format('create trigger trg_%1$s_updated_at before update on %1$I
                    for each row execute function core_set_updated_at()', t);
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Project-scoped feature tables: members read, owner/editor write.
do $$
declare t text;
begin
  foreach t in array array[
    'todo_tasks','todo_tags','todo_task_tags',
    'seating_guests','seating_tables','seating_assignments','seating_guest_constraints',
    'volunteer_members','volunteer_shifts',
    'photoshoot_locations','photoshoot_location_photos',
    'sheets_links','sheets_sync_logs'
  ] loop
    execute format('create policy %1$s_select_members on %1$I for select using (core_is_member(project_id))', t);
    execute format('create policy %1$s_insert_editors on %1$I for insert with check (core_can_edit(project_id))', t);
    execute format('create policy %1$s_update_editors on %1$I for update using (core_can_edit(project_id)) with check (core_can_edit(project_id))', t);
    execute format('create policy %1$s_delete_editors on %1$I for delete using (core_can_edit(project_id))', t);
  end loop;
end $$;

-- core_profiles: a user manages their own profile and sees profiles of co-members.
create policy core_profiles_select_comembers on core_profiles for select using (
  auth_user_id = auth.uid()
  or exists (
    select 1 from core_project_members a
    join core_project_members b on a.project_id = b.project_id
    where a.user_id = core_current_profile_id() and b.user_id = core_profiles.id
  )
);
create policy core_profiles_insert_self on core_profiles for insert with check (auth_user_id = auth.uid());
create policy core_profiles_update_self on core_profiles for update using (auth_user_id = auth.uid());

-- core_projects
create policy core_projects_select_members on core_projects for select using (core_is_member(id));
create policy core_projects_insert_authenticated on core_projects for insert with check (auth.uid() is not null);
create policy core_projects_update_editors on core_projects for update using (core_can_edit(id));
create policy core_projects_delete_owners on core_projects for delete using (core_is_owner(id));

-- core_project_members / invites: members read, owners manage.
create policy core_project_members_select_members on core_project_members for select using (core_is_member(project_id));
create policy core_project_members_insert_owners on core_project_members for insert with check (core_is_owner(project_id));
create policy core_project_members_update_owners on core_project_members for update using (core_is_owner(project_id));
create policy core_project_members_delete_owners on core_project_members for delete using (core_is_owner(project_id));

create policy core_project_invites_select_owners on core_project_invites for select using (core_is_owner(project_id));
create policy core_project_invites_insert_owners on core_project_invites for insert with check (core_is_owner(project_id));
create policy core_project_invites_delete_owners on core_project_invites for delete using (core_is_owner(project_id));

-- Accept an invite by token (adds the caller as a member).
create or replace function core_accept_invite(p_token uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv core_project_invites;
begin
  select * into inv from core_project_invites
   where token = p_token and accepted_at is null and expires_at > now();
  if not found then raise exception 'Invite invalid or expired'; end if;
  insert into core_project_members (project_id, user_id, role)
  values (inv.project_id, core_current_profile_id(), inv.role)
  on conflict (project_id, user_id) do nothing;
  update core_project_invites set accepted_at = now() where id = inv.id;
  return (select external_id from core_projects where id = inv.project_id);
end $$;
grant execute on function core_accept_invite(uuid) to authenticated;

-- ============ Realtime ============
alter publication supabase_realtime add table todo_tasks, seating_assignments, volunteer_shifts;
