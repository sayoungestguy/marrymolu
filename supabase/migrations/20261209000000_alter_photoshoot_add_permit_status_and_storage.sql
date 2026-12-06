-- Permit has three states in the UI: not needed / pending / approved.
create type photoshoot_permit_enum as enum ('not_needed', 'pending', 'approved');
alter table photoshoot_locations add column permit_status photoshoot_permit_enum not null default 'not_needed';
update photoshoot_locations set permit_status = 'approved' where has_permit;
alter table photoshoot_locations drop column has_permit;
create index idx_photoshoot_locations_project_id_sort_order on photoshoot_locations(project_id, sort_order);
create index idx_photoshoot_location_photos_location_id on photoshoot_location_photos(location_id);

-- Private bucket for reference photos. Object paths: <project external_id>/<location external_id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photoshoot', 'photoshoot', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create or replace function core_project_id_from_path(p_name text) returns bigint
language sql stable security definer set search_path = public as $$
  select id from core_projects where external_id::text = split_part(p_name, '/', 1)
$$;

create policy photoshoot_objects_select_members on storage.objects for select to authenticated
  using (bucket_id = 'photoshoot' and core_is_member(core_project_id_from_path(name)));
create policy photoshoot_objects_insert_editors on storage.objects for insert to authenticated
  with check (bucket_id = 'photoshoot' and core_can_edit(core_project_id_from_path(name)));
create policy photoshoot_objects_delete_editors on storage.objects for delete to authenticated
  using (bucket_id = 'photoshoot' and core_can_edit(core_project_id_from_path(name)));
