-- Invitation priority per event: A = must invite, B = nice to have, C = only if there's room.
alter table seating_guests
  add column church_priority text,
  add column banquet_priority text,
  add column is_young_child boolean not null default false,
  add constraint seating_guests_church_priority_check check (church_priority in ('A', 'B', 'C')),
  add constraint seating_guests_banquet_priority_check check (banquet_priority in ('A', 'B', 'C'));

-- Kid rule: the hotel may count children under a given age as no seat, half a seat or a full seat.
alter table core_projects
  add column kid_rule_enabled boolean not null default false,
  add column kid_age_limit smallint,
  add column kid_seat_weight numeric(2,1) not null default 0,
  add constraint core_projects_kid_age_limit_check check (kid_age_limit is null or kid_age_limit between 1 and 17),
  add constraint core_projects_kid_seat_weight_check check (kid_seat_weight in (0, 0.5, 1)),
  add constraint core_projects_kid_rule_needs_age check (not kid_rule_enabled or kid_age_limit is not null);
