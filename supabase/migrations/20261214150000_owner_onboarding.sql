-- =============================================================================
-- 20261214150000_owner_onboarding.sql
--
-- What this is for (task GP-92): GarmentPulse is a service any factory owner can
-- join by themselves. An owner first makes an account (email and password), and
-- then creates their own factory with create_factory(). The team admin and the
-- factory pass keys (20261214120000) are removed. Factories and their people
-- stay as they are.
-- Contract: docs/api-contract.md section 4.10.
--
-- Never edit an old migration. Add a NEW file for every change.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. What a factory now also remembers (empty for factories made before this)
-- -----------------------------------------------------------------------------
alter table public.factories
  add column location text check (location is null or length(btrim(location)) between 1 and 200),
  add column phone    text check (phone is null or phone ~ '^\+?[0-9 -]{6,20}$');


-- -----------------------------------------------------------------------------
-- 2. The sign-up guard: a new owner gets an account with no factory yet
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email    text := lower(trim(coalesce(new.email, '')));
  v_meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_code     text := upper(trim(coalesce(v_meta ->> 'invite_code', '')));
  v_name     text := trim(coalesce(v_meta ->> 'display_name', ''));
  v_name_bn  text := nullif(trim(coalesce(v_meta ->> 'display_name_bn', '')), '');
  v_approved public.approved_accounts;
  v_invite   public.invite_codes;
begin
  if v_email = '' then
    raise exception 'INVALID_INPUT';
  end if;

  -- Way 1: Sakib pre-approved this email. Role, name and Bangla name come
  -- from his list, never from what the person typed.
  select * into v_approved
  from public.approved_accounts a
  where a.email = v_email;

  if found then
    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (new.id, v_approved.display_name, v_approved.display_name_bn, v_email, v_approved.role,
            v_approved.factory_id);
    return new;
  end if;

  -- Way 2: a new owner. Only when no invite code was sent at all, so a wrong
  -- code can never turn into an owner. No profile and no factory yet: the
  -- account can see nothing until create_factory().
  if not (v_meta ? 'invite_code') and v_meta ->> 'signup_as' = 'owner' then
    if length(v_name) not between 1 and 80
       or (v_name_bn is not null and length(v_name_bn) > 80) then
      raise exception 'INVALID_INPUT';
    end if;
    return new;
  end if;

  -- Way 3: a good invite code. Anything else is refused.
  if v_code !~ '^[A-HJ-NP-Z2-9]{10}$' then
    raise exception 'INVALID_CODE';
  end if;

  -- Lock the code row, so two people cannot use the same code at the same moment.
  select * into v_invite
  from public.invite_codes c
  where c.code = v_code
    and c.used_at is null
    and c.expires_at > now()
  for update;

  if not found then
    raise exception 'INVALID_CODE';
  end if;

  if length(v_name) not between 1 and 80 then
    raise exception 'INVALID_INPUT';
  end if;

  if v_name_bn is not null and length(v_name_bn) > 80 then
    raise exception 'INVALID_INPUT';
  end if;

  -- The free plan holds only so many people. The factory row is locked first,
  -- so two sign-ups at the same moment cannot both take the last place.
  perform 1 from public.factories f where f.id = v_invite.factory_id for update;
  if public.factory_is_full(v_invite.factory_id) then
    raise exception 'USER_LIMIT_REACHED';
  end if;

  -- A worker code must carry a machine, and that machine must still be free.
  if v_invite.role = 'worker' then
    if v_invite.machine_id is null then
      raise exception 'INVALID_CODE';
    end if;
    if exists (
      select 1 from public.profiles p where p.machine_id = v_invite.machine_id
    ) then
      raise exception 'MACHINE_TAKEN';
    end if;
  end if;

  -- The role comes from the CODE, never from the person.
  insert into public.profiles (id, display_name, display_name_bn, email, role, machine_id, factory_id)
  values (
    new.id, v_name, v_name_bn, v_email, v_invite.role,
    case when v_invite.role = 'worker' then v_invite.machine_id end,
    v_invite.factory_id
  );

  update public.invite_codes
  set used_by = new.id, used_at = now()
  where id = v_invite.id;

  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Creating a factory
-- -----------------------------------------------------------------------------
-- Only for a logged-in person who belongs to no factory yet. They become its
-- owner. One person can never own or join a second one.
create function public.create_factory(factory_name text, location text, phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me       uuid := (select auth.uid());
  v_factory  text := btrim(coalesce(create_factory.factory_name, ''));
  v_location text := btrim(coalesce(create_factory.location, ''));
  v_phone    text := btrim(coalesce(create_factory.phone, ''));
  v_email    text;
  v_meta     jsonb;
  v_name     text;
  v_id       uuid;
begin
  if v_me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- One at a time for the same person, so a double click cannot make two.
  perform pg_advisory_xact_lock(hashtext(v_me::text));

  if exists (select 1 from public.profiles p where p.id = v_me) then
    raise exception 'NOT_ALLOWED';
  end if;

  if length(v_factory) not between 1 and 80
     or length(v_location) not between 1 and 200
     or v_phone !~ '^\+?[0-9 -]{6,20}$' then
    raise exception 'INVALID_INPUT';
  end if;

  select lower(btrim(u.email)), coalesce(u.raw_user_meta_data, '{}'::jsonb)
  into v_email, v_meta
  from auth.users u
  where u.id = v_me;

  v_name := btrim(coalesce(v_meta ->> 'display_name', ''));
  if v_email is null or length(v_name) not between 1 and 80 then
    raise exception 'INVALID_INPUT';
  end if;

  -- A trigger gives the new factory its five part types.
  insert into public.factories (name, location, phone)
  values (v_factory, v_location, v_phone)
  returning id into v_id;

  insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
  values (v_me, v_name, nullif(left(btrim(coalesce(v_meta ->> 'display_name_bn', '')), 80), ''),
          v_email, 'owner', v_id);

  return public.get_my_profile();
end;
$$;

revoke all on function public.create_factory(text, text, text) from public, anon;
grant execute on function public.create_factory(text, text, text) to authenticated;


-- -----------------------------------------------------------------------------
-- 4. The admin and the pass keys go away
-- -----------------------------------------------------------------------------
drop function public.am_i_admin();
drop function public.admin_list_factories();
drop function public.admin_create_factory(text);
drop function public.admin_new_factory_key(text);
drop function public.check_factory_key(text, text);
drop function public.require_admin();
drop function public.make_factory_key();
drop function public.factory_key_hash(text);

-- The admin logins were only for the admin page. They own nothing.
delete from auth.users u where u.id in (select a.user_id from public.admins a);

drop table public.factory_keys;
drop table public.admins;
drop table public.approved_admins;


-- -----------------------------------------------------------------------------
-- 5. Write it in the notebook of run files
-- -----------------------------------------------------------------------------
insert into public.applied_migrations (name, note) values
  ('20261214150000_owner_onboarding.sql', 'this file')
on conflict (name) do nothing;

commit;
