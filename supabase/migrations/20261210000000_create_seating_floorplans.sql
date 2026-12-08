-- SEAT-09: seat guests on the venue's own floor plan.

-- One floor-plan image per project (stored in the private `seating` bucket).
create table seating_floorplans (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null unique references core_projects(id) on delete cascade,
  storage_path  text not null,
  width         integer not null check (width > 0),
  height        integer not null check (height > 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);

create trigger trg_seating_floorplans_updated_at before update on seating_floorplans
  for each row execute function core_set_updated_at();
alter table seating_floorplans enable row level security;
create policy seating_floorplans_select_members on seating_floorplans for select using (core_is_member(project_id));
create policy seating_floorplans_insert_editors on seating_floorplans for insert with check (core_can_edit(project_id));
create policy seating_floorplans_update_editors on seating_floorplans for update using (core_can_edit(project_id)) with check (core_can_edit(project_id));
create policy seating_floorplans_delete_editors on seating_floorplans for delete using (core_can_edit(project_id));

-- Table pins on the plan: pos_x/pos_y are fractions (0..1) of the image width/height.
alter table seating_tables add column is_placed boolean not null default false;
alter table seating_tables add constraint seating_tables_pos_range
  check (pos_x between 0 and 1 and pos_y between 0 and 1);

-- Private bucket. Object paths: <project external_id>/floorplan/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seating', 'seating', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy seating_objects_select_members on storage.objects for select to authenticated
  using (bucket_id = 'seating' and core_is_member(core_project_id_from_path(name)));
create policy seating_objects_insert_editors on storage.objects for insert to authenticated
  with check (bucket_id = 'seating' and core_can_edit(core_project_id_from_path(name)));
create policy seating_objects_delete_editors on storage.objects for delete to authenticated
  using (bucket_id = 'seating' and core_can_edit(core_project_id_from_path(name)));
