-- BUDG: budget, expenses and payments. Money is stored in cents (bigint) to avoid rounding errors.

alter table core_projects
  add column budget_total bigint check (budget_total is null or budget_total >= 0),
  add column currency text not null default 'SGD' check (currency ~ '^[A-Z]{3}$'),
  add column budget_gift_scenarios jsonb;

create table budget_categories (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
create unique index uq_budget_categories_project_id_name on budget_categories(project_id, lower(name));

create table budget_items (
  id             bigint generated always as identity primary key,
  external_id    uuid not null unique default gen_random_uuid(),
  project_id     bigint not null references core_projects(id) on delete cascade,
  category_id    bigint not null references budget_categories(id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 120),
  quantity_note  text check (char_length(quantity_note) <= 40),
  estimate_cents bigint check (estimate_cents >= 0),
  quoted_cents   bigint check (quoted_cents >= 0),
  tax_rate       numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  status         text not null default 'idea' check (status in ('idea', 'quoted', 'booked', 'paid', 'not_needed')),
  vendor         text check (char_length(vendor) <= 100),
  notes          text check (char_length(notes) <= 500),
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid default auth.uid()
);
create index idx_budget_items_project_id on budget_items(project_id);
create index idx_budget_items_category_id on budget_items(category_id);

create table budget_payments (
  id            bigint generated always as identity primary key,
  external_id   uuid not null unique default gen_random_uuid(),
  project_id    bigint not null references core_projects(id) on delete cascade,
  item_id       bigint not null references budget_items(id) on delete cascade,
  label         text not null default 'Payment' check (char_length(label) between 1 and 40),
  amount_cents  bigint not null check (amount_cents > 0),
  due_date      date,
  is_paid       boolean not null default false,
  paid_on       date,
  paid_by       text check (char_length(paid_by) <= 40),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
create index idx_budget_payments_project_id_due_date on budget_payments(project_id, due_date) where not is_paid;
create index idx_budget_payments_item_id on budget_payments(item_id);

-- Children must belong to the same project as their parent.
create or replace function budget_check_project() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'budget_items' then
    if not exists (select 1 from budget_categories c where c.id = new.category_id and c.project_id = new.project_id) then
      raise exception 'category belongs to another project';
    end if;
  else
    if not exists (select 1 from budget_items i where i.id = new.item_id and i.project_id = new.project_id) then
      raise exception 'item belongs to another project';
    end if;
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['budget_categories', 'budget_items', 'budget_payments'] loop
    execute format('create trigger trg_%1$s_updated_at before update on %1$I for each row execute function core_set_updated_at()', t);
    execute format('alter table %I enable row level security', t);
    execute format('create policy %1$s_select_members on %1$I for select using (core_is_member(project_id))', t);
    execute format('create policy %1$s_insert_editors on %1$I for insert with check (core_can_edit(project_id))', t);
    execute format('create policy %1$s_update_editors on %1$I for update using (core_can_edit(project_id)) with check (core_can_edit(project_id))', t);
    execute format('create policy %1$s_delete_editors on %1$I for delete using (core_can_edit(project_id))', t);
  end loop;
end $$;

create trigger trg_budget_items_check_project before insert or update on budget_items
  for each row execute function budget_check_project();
create trigger trg_budget_payments_check_project before insert or update on budget_payments
  for each row execute function budget_check_project();
