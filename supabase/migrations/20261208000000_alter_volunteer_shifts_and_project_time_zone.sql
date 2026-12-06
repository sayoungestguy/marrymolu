-- Duties can exist without a volunteer ("Unassigned"); deleting a volunteer keeps their duties.
alter table volunteer_shifts alter column member_id drop not null;
alter table volunteer_shifts drop constraint volunteer_shifts_member_id_fkey;
alter table volunteer_shifts
  add constraint volunteer_shifts_member_id_fkey
  foreign key (member_id) references volunteer_members(id) on delete set null;
alter table volunteer_shifts
  add constraint volunteer_shifts_time_order_check
  check (start_at is null or end_at is null or end_at > start_at);
create index idx_volunteer_shifts_member_id on volunteer_shifts(member_id);

-- Times on the run sheet are entered and shown in the wedding's local time zone.
alter table core_projects add column time_zone text not null default 'Asia/Singapore';
