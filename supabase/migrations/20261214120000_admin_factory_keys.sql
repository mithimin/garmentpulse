-- =============================================================================
-- 20261214120000_admin_factory_keys.sql
--
-- What this is for (task GP-89): a factory can no longer be registered by just
-- anyone. A team ADMIN makes the factory and its PASS KEY, and only somebody
-- with that name and key can register as its owner.
-- Contract: docs/api-contract.md sections 4.10 and 4.18.
--
--   1. Admins: people who belong to NO factory. They have no profile, so every
--      factory rule already shows them nothing.
--   2. Pass keys: one for each factory, stored scrambled (a hash), never as text.
--   3. The sign-up guard: a new owner now needs the key.
--   4. The functions of the admin page.
--
-- Never edit an old migration. Add a NEW file for every change.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Admins
-- -----------------------------------------------------------------------------
-- "This email may become an admin in the next few minutes." Only the secret key
-- can write here (scripts/make-admin.mjs writes the row and creates the login
-- straight after it). The row is used up by that one sign-up.
create table public.approved_admins (
  email      text primary key check (email = lower(btrim(email))),
  expires_at timestamptz not null default now() + interval '5 minutes'
);

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.approved_admins enable row level security;
alter table public.admins          enable row level security;
revoke all on public.approved_admins, public.admins from anon, authenticated;
grant select, insert, update, delete on public.approved_admins to service_role;


-- -----------------------------------------------------------------------------
-- 2. Pass keys
-- -----------------------------------------------------------------------------
create table public.factory_keys (
  factory_id uuid primary key references public.factories (id) on delete cascade,
  key_hash   text not null unique,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  used_at    timestamptz,
  used_by    uuid references auth.users (id) on delete set null
);

alter table public.factory_keys enable row level security;
revoke all on public.factory_keys from anon, authenticated;

-- The scrambled form of a key. Capitals, spaces and dashes do not matter.
create function public.factory_key_hash(p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(
    sha256(convert_to(regexp_replace(upper(coalesce(p_key, '')), '[\s-]', '', 'g'), 'UTF8')),
    'hex');
$$;

-- A new random key: 16 letters and numbers without look-alikes, shown in fours.
-- 256 divides evenly by 32, so every letter is equally likely.
create function public.make_factory_key()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes   bytea := extensions.gen_random_bytes(16);
  v_key     text := '';
begin
  for i in 0..15 loop
    if i > 0 and i % 4 = 0 then
      v_key := v_key || '-';
    end if;
    v_key := v_key || substr(c_letters, get_byte(v_bytes, i) % 32 + 1, 1);
  end loop;
  return v_key;
end;
$$;

revoke all on function public.factory_key_hash(text) from public, anon, authenticated;
revoke all on function public.make_factory_key()     from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- 3. The sign-up guard
-- -----------------------------------------------------------------------------
-- The same guard as before (20261212100000), with two changes: the admin way in
-- is new, and registering a factory now needs its pass key.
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
  v_factory      uuid;
  v_factory_name text := trim(coalesce(v_meta ->> 'factory_name', ''));
begin
  if v_email = '' then
    raise exception 'INVALID_INPUT';
  end if;

  -- Way 0: an admin made by the team's script. No profile and no factory.
  delete from public.approved_admins a
  where a.email = v_email and a.expires_at > now();

  if found then
    insert into public.admins (user_id) values (new.id);
    return new;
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

  -- Way 2: the owner of a factory an admin made. Only when no invite code was
  -- sent at all, so a wrong code can never turn into an owner.
  if not (v_meta ? 'invite_code') and v_meta ? 'factory_name' then
    -- Lock the key row, so two people cannot use the same key at the same moment.
    -- One answer for a wrong name, a wrong key and a used key.
    select k.factory_id into v_factory
    from public.factory_keys k
    join public.factories f on f.id = k.factory_id
    where k.key_hash = public.factory_key_hash(v_meta ->> 'factory_key')
      and k.used_at is null
      and lower(f.name) = lower(v_factory_name)
    for update of k;

    if not found then
      raise exception 'INVALID_KEY';
    end if;

    if length(v_name) not between 1 and 80
       or (v_name_bn is not null and length(v_name_bn) > 80) then
      raise exception 'INVALID_INPUT';
    end if;

    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (new.id, v_name, v_name_bn, v_email, 'owner', v_factory);

    update public.factory_keys
    set used_at = now(), used_by = new.id
    where factory_id = v_factory;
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
-- 4. The functions
-- -----------------------------------------------------------------------------
-- Stops everyone who is not a logged-in admin. Used inside the admin functions.
create function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if not exists (select 1 from public.admins a where a.user_id = (select auth.uid())) then
    raise exception 'NOT_ALLOWED';
  end if;
end;
$$;

revoke all on function public.require_admin() from public, anon, authenticated;

create function public.am_i_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  return jsonb_build_object(
    'is_admin',
    exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
end;
$$;

-- Names, dates, plan and key state only. Never anything from inside a factory.
create function public.admin_list_factories()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', f.id,
        'name', f.name,
        'plan', f.plan,
        'created_at', f.created_at,
        'has_owner', exists (
          select 1 from public.profiles p where p.factory_id = f.id and p.role = 'owner'),
        'key_state', case when k.factory_id is null then 'none'
                          when k.used_at is null then 'waiting'
                          else 'used' end,
        'key_created_at', k.created_at
      )
      order by f.created_at desc, f.name)
    from public.factories f
    left join public.factory_keys k on k.factory_id = f.id
  ), '[]'::jsonb);
end;
$$;

create function public.admin_create_factory(factory_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(admin_create_factory.factory_name, ''));
  v_id   uuid;
  v_key  text;
begin
  perform public.require_admin();

  if length(v_name) not between 1 and 80 then
    raise exception 'INVALID_INPUT';
  end if;

  -- One at a time for the same name, so a double click cannot make two.
  perform pg_advisory_xact_lock(hashtext(lower(v_name)));
  if exists (select 1 from public.factories f where lower(f.name) = lower(v_name)) then
    raise exception 'NAME_TAKEN';
  end if;

  -- A trigger gives the new factory its five part types.
  insert into public.factories (name) values (v_name) returning id into v_id;

  v_key := public.make_factory_key();
  insert into public.factory_keys (factory_id, key_hash, created_by)
  values (v_id, public.factory_key_hash(v_key), (select auth.uid()));

  return jsonb_build_object(
    'factory', jsonb_build_object('id', v_id, 'name', v_name),
    'key', v_key);
end;
$$;

create function public.admin_new_factory_key(factory_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id   uuid;
  v_name text;
  v_key  text;
begin
  perform public.require_admin();

  -- Text that is not an id is answered like an id that does not exist.
  begin
    v_id := admin_new_factory_key.factory_id::uuid;
  exception when others then
    raise exception 'NOT_FOUND';
  end;

  select f.name into v_name from public.factories f where f.id = v_id;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  v_key := public.make_factory_key();
  insert into public.factory_keys (factory_id, key_hash, created_by)
  values (v_id, public.factory_key_hash(v_key), (select auth.uid()))
  on conflict on constraint factory_keys_pkey do update
  set key_hash   = excluded.key_hash,
      created_at = now(),
      created_by = excluded.created_by,
      used_at    = null,
      used_by    = null;

  return jsonb_build_object(
    'factory', jsonb_build_object('id', v_id, 'name', v_name),
    'key', v_key);
end;
$$;

-- Works before login, so the website can say clearly what is wrong. A key is
-- far too long to be guessed, and the answer never says which part was wrong.
create function public.check_factory_key(factory_name text, factory_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.factory_keys k
    join public.factories f on f.id = k.factory_id
    where k.key_hash = public.factory_key_hash(check_factory_key.factory_key)
      and k.used_at is null
      and lower(f.name) = lower(btrim(coalesce(check_factory_key.factory_name, '')))
  ) then
    raise exception 'INVALID_KEY';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.am_i_admin()                    from public, anon;
revoke all on function public.admin_list_factories()          from public, anon;
revoke all on function public.admin_create_factory(text)      from public, anon;
revoke all on function public.admin_new_factory_key(text)     from public, anon;
revoke all on function public.check_factory_key(text, text)   from public;

grant execute on function public.am_i_admin()                  to authenticated;
grant execute on function public.admin_list_factories()        to authenticated;
grant execute on function public.admin_create_factory(text)    to authenticated;
grant execute on function public.admin_new_factory_key(text)   to authenticated;
grant execute on function public.check_factory_key(text, text) to anon, authenticated;


-- -----------------------------------------------------------------------------
-- 5. Write it in the notebook of run files
-- -----------------------------------------------------------------------------
insert into public.applied_migrations (name, note) values
  ('20261214120000_admin_factory_keys.sql', 'this file')
on conflict (name) do nothing;

commit;
