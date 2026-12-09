-- VOL: a duty can have several volunteers, each checked in separately.
create table volunteer_shift_members (
  id             bigint generated always as identity primary key,
  external_id    uuid not null unique default gen_random_uuid(),
  project_id     bigint not null references core_projects(id) on delete cascade,
  shift_id       bigint not null references volunteer_shifts(id) on delete cascade,
  member_id      bigint not null references volunteer_members(id) on delete cascade,
  is_checked_in  boolean not null default false,
  checked_in_at  timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid default auth.uid(),
  unique (shift_id, member_id)
);
create index idx_volunteer_shift_members_project_id on volunteer_shift_members(project_id);
create index idx_volunteer_shift_members_member_id on volunteer_shift_members(member_id);

create trigger trg_volunteer_shift_members_updated_at before update on volunteer_shift_members
  for each row execute function core_set_updated_at();

-- The duty and the volunteer must both belong to the row's project.
create or replace function volunteer_shift_members_check_project() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from volunteer_shifts s where s.id = new.shift_id and s.project_id = new.project_id)
     or not exists (select 1 from volunteer_members m where m.id = new.member_id and m.project_id = new.project_id) then
    raise exception 'duty and volunteer must belong to the same project';
  end if;
  return new;
end $$;
create trigger trg_volunteer_shift_members_check_project before insert or update on volunteer_shift_members
  for each row execute function volunteer_shift_members_check_project();

alter table volunteer_shift_members enable row level security;
create policy volunteer_shift_members_select_members on volunteer_shift_members for select using (core_is_member(project_id));
create policy volunteer_shift_members_insert_editors on volunteer_shift_members for insert with check (core_can_edit(project_id));
create policy volunteer_shift_members_update_editors on volunteer_shift_members for update using (core_can_edit(project_id)) with check (core_can_edit(project_id));
create policy volunteer_shift_members_delete_editors on volunteer_shift_members for delete using (core_can_edit(project_id));

-- Move existing single assignments (and their check-in) into the new table.
insert into volunteer_shift_members (project_id, shift_id, member_id, is_checked_in, checked_in_at, created_by)
select s.project_id, s.id, s.member_id, s.is_checked_in, case when s.is_checked_in then s.updated_at end, s.created_by
from volunteer_shifts s
where s.member_id is not null;

alter table volunteer_shifts drop column member_id, drop column is_checked_in;

-- Short notes per volunteer (e.g. "confirmed", "driving the bridal car").
alter table volunteer_members add column notes text;
