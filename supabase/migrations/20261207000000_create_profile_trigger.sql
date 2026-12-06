-- Create a core_profiles row automatically for every new auth user
-- (password sign-up passes username/display_name in metadata; Google users get a generated username).
create or replace function core_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base  text;
  uname text;
  tries int := 0;
begin
  base := lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  base := left(regexp_replace(base, '[^a-z0-9_.]', '', 'g'), 24);
  if length(base) < 3 then base := base || 'user'; end if;
  uname := base;
  while exists (select 1 from core_profiles where username = uname) and tries < 50 loop
    tries := tries + 1;
    uname := base || (floor(random() * 9000) + 1000)::int::text;
  end loop;

  insert into core_profiles (auth_user_id, username, email, display_name, avatar_url)
  values (
    new.id,
    uname,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name',
             new.raw_user_meta_data->>'full_name',
             new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end $$;

create trigger trg_auth_users_create_profile
  after insert on auth.users
  for each row execute function core_handle_new_user();

-- Backfill any users who signed up before this trigger existed.
insert into core_profiles (auth_user_id, username, email)
select u.id, 'user' || substr(replace(u.id::text, '-', ''), 1, 10), u.email
from auth.users u
where not exists (select 1 from core_profiles p where p.auth_user_id = u.id);
