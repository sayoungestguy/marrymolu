-- Church ceremony details on the project (optional; many weddings start with a church service).
alter table core_projects
  add column has_church boolean not null default false,
  add column church_name text,
  add column church_address text,
  add column church_time time;

-- Which events each guest is invited to. Seating only covers banquet guests.
alter table seating_guests
  add column attends_church boolean not null default false,
  add column attends_banquet boolean not null default true,
  add constraint seating_guests_attends_something check (attends_church or attends_banquet);

create index idx_seating_guests_project_id_attends_banquet on seating_guests(project_id) where attends_banquet;
