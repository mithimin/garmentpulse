-- =============================================================================
-- 20261214160000_ban_everywhere.sql
--
-- What this is for (task GP-91): until now a ban was only checked when the app
-- asked for the person's profile (get_my_profile). A banned person could still
-- sign in and call other functions or read tables directly. From now on the
-- database refuses them everywhere:
--   * every function answers ACCOUNT_BANNED,
--   * the locks on rows and files (Row Level Security) show them nothing,
--   * the invite codes they made but nobody used stop working, so a banned
--     manager cannot sign up again with one of their own codes.
--
-- How: almost everything asks three shared helpers who the caller is
-- (require_role, get_my_role, my_factory_id). They now check the ban mark.
--
-- Contract: docs/api-contract.md section 4.16. Never edit an old migration.
-- Run it with the repo's scripts, not by hand in the dashboard.
-- =============================================================================

begin;


-- -----------------------------------------------------------------------------
-- 1. One place that says "you are banned". Only other functions call it.
-- -----------------------------------------------------------------------------
create function public.refuse_banned()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.banned_at is not null
  ) then
    raise exception 'ACCOUNT_BANNED';
  end if;
end;
$$;

revoke all on function public.refuse_banned() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. The shared helpers. A banned person has no role and no factory, so the
--    row and file locks, which ask these two, show them nothing.
-- -----------------------------------------------------------------------------
create or replace function public.get_my_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid()) and banned_at is null;
$$;

create or replace function public.my_factory_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.factory_id from public.profiles p where p.id = (select auth.uid()) and p.banned_at is null;
$$;

create or replace function public.require_role(p_allowed public.user_role[])
returns public.user_role
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  perform public.refuse_banned();

  v_role := public.get_my_role();

  if v_role is null or not (v_role = any (p_allowed)) then
    raise exception 'NOT_ALLOWED';
  end if;

  return v_role;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. The three functions that did not go through require_role. Apart from the
--    ban check they work as before.
-- -----------------------------------------------------------------------------
create or replace function public.get_expense(expense_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me      uuid;
  v_role    public.user_role;
  v_expense public.expenses;
begin
  v_me := (select auth.uid());
  if v_me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();
  v_role := public.get_my_role();

  select * into v_expense
  from public.expenses e
  where e.id = public.try_uuid(get_expense.expense_id)
    and e.factory_id = public.my_factory_id();

  -- coalesce: an empty value must mean "no", never "let them in".
  if not found
     or not coalesce(
       v_role in ('manager', 'owner')
       or (v_role = 'technician' and v_expense.technician_id = v_me),
       false
     ) then
    raise exception 'NOT_FOUND';
  end if;

  return public.expense_json(v_expense);
end;
$$;

create or replace function public.list_people()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();

  v_role := public.get_my_role();
  if v_role is null or v_role not in ('manager', 'owner') then
    raise exception 'NOT_ALLOWED';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'display_name', p.display_name,
        'display_name_bn', p.display_name_bn,
        'role', p.role,
        'banned', p.banned_at is not null
      )
      order by p.display_name
    )
    from public.profiles p
    where p.factory_id = public.my_factory_id()
      and (
           (v_role = 'manager' and p.role in ('worker', 'technician'))
        or (v_role = 'owner' and p.role = 'manager')
      )
  ), '[]'::jsonb);
end;
$$;

create or replace function public.ban_person(person_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role   public.user_role;
  v_target public.profiles;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();
  if person_id is null then
    raise exception 'INVALID_INPUT';
  end if;

  v_role := public.get_my_role();
  if v_role is null or v_role not in ('manager', 'owner') then
    raise exception 'NOT_ALLOWED';
  end if;

  -- Nobody bans themselves.
  if person_id = (select auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;

  -- Another factory's person looks like "not found", as everywhere else.
  select * into v_target from public.profiles
  where id = person_id and factory_id = public.my_factory_id();
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- The manager may ban workers and technicians; the owner may ban managers.
  if not (
       (v_role = 'manager' and v_target.role in ('worker', 'technician'))
    or (v_role = 'owner' and v_target.role = 'manager')
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  -- Already banned: nothing changes, the first ban time is kept.
  update public.profiles
  set banned_at = coalesce(banned_at, now())
  where id = person_id;

  -- Codes this person made and nobody used stop working now. Nothing is
  -- deleted. A worker code also lets go of its machine.
  update public.invite_codes c
  set expires_at = now(), machine_id = null
  where c.created_by = person_id
    and c.used_at is null
    and c.expires_at > now();

  return jsonb_build_object('id', person_id, 'banned', true);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. The same for people who were banned before this file.
-- -----------------------------------------------------------------------------
update public.invite_codes c
set expires_at = now(), machine_id = null
from public.profiles p
where p.id = c.created_by
  and p.banned_at is not null
  and c.used_at is null
  and c.expires_at > now();


-- -----------------------------------------------------------------------------
-- create_factory (20261214150000) is new and does not ask the shared helpers.
-- A banned person was already refused (they are in a factory), but with another
-- word. This gives the same answer as everywhere else.
-- -----------------------------------------------------------------------------
create or replace function public.create_factory(factory_name text, location text, phone text)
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
  perform public.refuse_banned();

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


insert into public.applied_migrations (name, note) values
  ('20261214160000_ban_everywhere.sql', 'this file')
on conflict (name) do nothing;

commit;
