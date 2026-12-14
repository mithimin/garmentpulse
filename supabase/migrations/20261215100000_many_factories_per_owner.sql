-- =============================================================================
-- 20261215100000_many_factories_per_owner.sql
--
-- What this is for (task GP-94):
--   * one owner can have several factories and move between them,
--   * one factory can have several owners (partners), who join with a one-time
--     OWNER code made by the owner who created the factory.
--
-- How: a new table, factory_members, says who belongs to which factory.
-- profiles.factory_id now means "the factory this person is looking at". Only
-- owners ever have more than one, so for everybody else nothing changes, and
-- every factory rule keeps working as before.
--
-- Contract: docs/api-contract.md section 4.19. Never edit an old migration.
-- It needs 20261214160000_ban_everywhere.sql (refuse_banned).
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Who belongs to which factory
-- -----------------------------------------------------------------------------
create table public.factory_members (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  factory_id uuid not null references public.factories (id) on delete cascade,
  is_creator boolean not null default false,
  joined_at  timestamptz not null default clock_timestamp(),
  removed_at timestamptz,
  primary key (profile_id, factory_id)
);

create unique index factory_members_one_creator
  on public.factory_members (factory_id) where is_creator;
create index factory_members_factory_idx on public.factory_members (factory_id);

alter table public.factory_members enable row level security;
revoke all on public.factory_members from anon, authenticated;

-- Everybody who exists now. In each factory the oldest owner is the creator.
insert into public.factory_members (profile_id, factory_id, is_creator, joined_at)
select p.id, p.factory_id,
       p.role = 'owner'
         and row_number() over (partition by p.factory_id, p.role order by p.created_at, p.id) = 1,
       p.created_at
from public.profiles p;

-- Every new person is written down too, however their profile is made. The
-- first owner of a factory is its creator.
create function public.profiles_add_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.factory_members (profile_id, factory_id, is_creator)
  values (
    new.id, new.factory_id,
    new.role = 'owner' and not exists (
      select 1 from public.factory_members m where m.factory_id = new.factory_id and m.is_creator)
  )
  on conflict (profile_id, factory_id) do nothing;
  return new;
end;
$$;

revoke all on function public.profiles_add_membership() from public, anon, authenticated;

create trigger profiles_add_membership
  after insert or update of factory_id on public.profiles
  for each row execute function public.profiles_add_membership();


-- -----------------------------------------------------------------------------
-- 2. The "same factory" guards for things an OWNER writes
-- -----------------------------------------------------------------------------
-- They pointed at "this person's one factory". They now point at membership, so
-- old rows stay right when an owner looks at another factory.
alter table public.invite_codes
  drop constraint invite_codes_used_by_fkey,
  add constraint invite_codes_used_by_fkey
    foreign key (used_by, factory_id) references public.factory_members (profile_id, factory_id)
    on delete set null (used_by),
  drop constraint invite_codes_maker_same_factory,
  add constraint invite_codes_maker_same_factory
    foreign key (created_by, factory_id) references public.factory_members (profile_id, factory_id);

alter table public.expenses
  drop constraint expenses_decider_same_factory,
  add constraint expenses_decider_same_factory
    foreign key (decided_by, factory_id) references public.factory_members (profile_id, factory_id);

alter table public.part_limits
  drop constraint part_limits_setter_same_factory,
  add constraint part_limits_setter_same_factory
    foreign key (set_by, factory_id) references public.factory_members (profile_id, factory_id);

alter table public.part_types
  drop constraint part_types_maker_same_factory,
  add constraint part_types_maker_same_factory
    foreign key (created_by, factory_id) references public.factory_members (profile_id, factory_id);

alter table public.assistant_usage
  drop constraint assistant_usage_same_factory,
  add constraint assistant_usage_same_factory
    foreign key (profile_id, factory_id) references public.factory_members (profile_id, factory_id)
    on delete cascade;

-- An owner code is new.
alter table public.invite_codes
  drop constraint invite_codes_role_check,
  add constraint invite_codes_role_check
    check (role in ('owner', 'worker', 'technician', 'manager'));


-- -----------------------------------------------------------------------------
-- 3. The shared helpers
-- -----------------------------------------------------------------------------
create or replace function public.my_factory_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.factory_id
  from public.profiles p
  join public.factory_members m
    on m.profile_id = p.id and m.factory_id = p.factory_id and m.removed_at is null
  where p.id = (select auth.uid()) and p.banned_at is null;
$$;

-- Did the caller create the factory they are looking at?
create function public.am_i_factory_creator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.factory_members m
    where m.profile_id = (select auth.uid()) and m.factory_id = public.my_factory_id()
      and m.is_creator
  );
$$;

revoke all on function public.am_i_factory_creator() from public, anon, authenticated;

-- The free plan counts every member of the factory, also an owner who is looking
-- at another factory right now.
create or replace function public.factory_is_full(p_factory uuid, p_count_codes boolean default false)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (select count(*) from public.factory_members m
             where m.factory_id = f.id and m.removed_at is null)
            + case when p_count_codes then (
                select count(*) from public.invite_codes c
                where c.factory_id = f.id and c.used_at is null and c.expires_at > now()
              ) else 0 end
            >= public.plan_user_limit(f.plan)
     from public.factories f
     where f.id = p_factory),
    false
  );
$$;

-- -----------------------------------------------------------------------------
-- 4. Older functions, with their small changes
-- -----------------------------------------------------------------------------
-- require_role: a person with no factory may do nothing.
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

  -- An owner who was removed from the factory they were looking at has none.
  if v_role is null or not (v_role = any (p_allowed)) or public.my_factory_id() is null then
    raise exception 'NOT_ALLOWED';
  end if;

  return v_role;
end;
$$;

-- get_my_profile: the same answer for an owner with no factory left.
create or replace function public.get_my_profile()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_machine public.machines;
begin
  if (select auth.uid()) is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_profile from public.profiles where id = (select auth.uid());
  if not found then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_profile.banned_at is not null then
    raise exception 'ACCOUNT_BANNED';
  end if;

  -- An owner removed from their only factory is like a new account again.
  if public.my_factory_id() is null then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_profile.machine_id is not null then
    select * into v_machine from public.machines where id = v_profile.machine_id;
  end if;

  return jsonb_build_object(
    'id', v_profile.id,
    'display_name', v_profile.display_name,
    'display_name_bn', v_profile.display_name_bn,
    'email', v_profile.email,
    'role', v_profile.role,
    'factory', (
      select jsonb_build_object(
        'id', f.id, 'name', f.name, 'plan', f.plan,
        'limits', jsonb_build_object(
          'users', public.plan_user_limit(f.plan),
          'history_months', public.plan_history_months(f.plan)
        )
      )
      from public.factories f
      where f.id = v_profile.factory_id
    ),
    -- null when no machine is assigned
    'machine', case
      when v_profile.machine_id is null or v_machine.id is null then null
      else jsonb_build_object(
        'id', v_machine.id,
        'name', v_machine.name,
        'name_bn', v_machine.name_bn,
        'code', v_machine.code,
        'seat', v_machine.seat,
        'floor', v_machine.floor
      )
    end
  );
end;
$$;

-- The sign-up guard: an owner code also checks the factory's name.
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

  -- An owner code also needs the factory's name, so a code typed for the wrong
  -- factory does nothing.
  if v_invite.role = 'owner' and not exists (
    select 1 from public.factories f
    where f.id = v_invite.factory_id
      and lower(f.name) = lower(btrim(coalesce(v_meta ->> 'factory_name', '')))
  ) then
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

-- Owner codes, made only by the factory's creator.
create or replace function public.create_invite_code(role text, machine_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller     public.user_role;
  v_wanted     text;
  v_machine_id uuid;
  v_row        public.invite_codes;
  v_try        int := 0;
  v_constraint text;
begin
  v_caller := public.require_role(array['owner', 'manager']::public.user_role[]);

  v_wanted := lower(trim(coalesce(create_invite_code.role, '')));
  if v_wanted not in ('owner', 'manager', 'worker', 'technician') then
    raise exception 'INVALID_INPUT';
  end if;

  if not (
    (v_caller = 'owner'   and v_wanted = 'manager')
    or (v_caller = 'owner' and v_wanted = 'owner' and public.am_i_factory_creator())
    or (v_caller = 'manager' and v_wanted in ('worker', 'technician'))
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  -- A new code is a place held for one more person: no more than the plan allows.
  if public.factory_is_full(public.my_factory_id(), true) then
    raise exception 'USER_LIMIT_REACHED';
  end if;

  if v_wanted = 'worker' then
    v_machine_id := public.try_uuid(create_invite_code.machine_id);
    perform 1 from public.machines m
    where m.id = v_machine_id and m.retired_at is null
      and m.factory_id = public.my_factory_id()
    for update;
    if not found then
      raise exception 'NOT_FOUND';
    end if;

    update public.invite_codes c
    set machine_id = null
    where c.machine_id = v_machine_id
      and c.used_at is null
      and c.expires_at <= now();

    if exists (select 1 from public.profiles p where p.machine_id = v_machine_id)
       or exists (
         select 1 from public.invite_codes c
         where c.machine_id = v_machine_id and c.used_at is null
       ) then
      raise exception 'MACHINE_TAKEN';
    end if;
  elsif create_invite_code.machine_id is not null then
    raise exception 'INVALID_INPUT';
  end if;

  loop
    v_try := v_try + 1;
    begin
      insert into public.invite_codes (code, role, created_by, machine_id)
      values (
        public.generate_invite_code(),
        v_wanted::public.user_role,
        (select auth.uid()),
        v_machine_id
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'invite_codes_one_unused_machine' then
        raise exception 'MACHINE_TAKEN';
      end if;
      if v_try >= 5 then
        raise;
      end if;
    end;
  end loop;

  return jsonb_build_object(
    'code', v_row.code,
    'role', v_row.role,
    'machine_id', v_row.machine_id,
    'created_at', v_row.created_at,
    'expires_at', v_row.expires_at
  );
end;
$$;

-- Only this factory's codes.
create or replace function public.list_invite_codes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['owner', 'manager']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'code', c.code,
          'role', c.role,
          'created_at', c.created_at,
          'expires_at', c.expires_at
        )
        order by c.created_at desc
      ),
      '[]'::jsonb
    )
    from public.invite_codes c
    where c.created_by = (select auth.uid())
      and c.factory_id = public.my_factory_id()
      and c.used_at is null
      and c.expires_at > now()
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. Several factories for one owner
-- -----------------------------------------------------------------------------
-- A new account creates its first factory. An owner may create more; the app
-- then shows the new one.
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
  v_profile  public.profiles;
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

  select * into v_profile from public.profiles p where p.id = v_me;
  if v_profile.id is not null and v_profile.role <> 'owner' then
    raise exception 'NOT_ALLOWED';
  end if;

  if length(v_factory) not between 1 and 80
     or length(v_location) not between 1 and 200
     or v_phone !~ '^\+?[0-9 -]{6,20}$' then
    raise exception 'INVALID_INPUT';
  end if;

  -- One owner's factories need different names, or the menu could not tell them apart.
  if exists (
    select 1 from public.factory_members m
    join public.factories f on f.id = m.factory_id
    where m.profile_id = v_me and m.removed_at is null and lower(f.name) = lower(v_factory)
  ) then
    raise exception 'NAME_TAKEN';
  end if;

  if v_profile.id is null then
    select lower(btrim(u.email)), coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_email, v_meta
    from auth.users u
    where u.id = v_me;

    v_name := btrim(coalesce(v_meta ->> 'display_name', ''));
    if v_email is null or length(v_name) not between 1 and 80 then
      raise exception 'INVALID_INPUT';
    end if;
  end if;

  -- A trigger gives the new factory its five part types.
  insert into public.factories (name, location, phone)
  values (v_factory, v_location, v_phone)
  returning id into v_id;

  if v_profile.id is null then
    -- A trigger writes the membership and makes this person the creator.
    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (v_me, v_name, nullif(left(btrim(coalesce(v_meta ->> 'display_name_bn', '')), 80), ''),
            v_email, 'owner', v_id);
  else
    insert into public.factory_members (profile_id, factory_id, is_creator)
    values (v_me, v_id, true);
    update public.profiles p set factory_id = v_id where p.id = v_me;
  end if;

  return public.get_my_profile();
end;
$$;

-- An account that already exists joins a factory as a partner owner.
create function public.join_factory(factory_name text, code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me      uuid := (select auth.uid());
  v_code    text := upper(btrim(coalesce(join_factory.code, '')));
  v_profile public.profiles;
  v_invite  public.invite_codes;
  v_email   text;
  v_meta    jsonb;
  v_name    text;
begin
  if v_me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();
  perform pg_advisory_xact_lock(hashtext(v_me::text));

  select * into v_profile from public.profiles p where p.id = v_me;
  if v_profile.id is not null and v_profile.role <> 'owner' then
    raise exception 'NOT_ALLOWED';
  end if;

  select c.* into v_invite
  from public.invite_codes c
  join public.factories f on f.id = c.factory_id
  where c.code = v_code
    and c.role = 'owner'
    and c.used_at is null
    and c.expires_at > now()
    and lower(f.name) = lower(btrim(coalesce(join_factory.factory_name, '')))
  for update of c;

  if not found then
    raise exception 'INVALID_CODE';
  end if;

  -- Already an owner of this factory: nothing to join.
  if exists (
    select 1 from public.factory_members m
    where m.profile_id = v_me and m.factory_id = v_invite.factory_id and m.removed_at is null
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  perform 1 from public.factories f where f.id = v_invite.factory_id for update;
  if public.factory_is_full(v_invite.factory_id) then
    raise exception 'USER_LIMIT_REACHED';
  end if;

  if v_profile.id is null then
    select lower(btrim(u.email)), coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_email, v_meta
    from auth.users u
    where u.id = v_me;

    v_name := btrim(coalesce(v_meta ->> 'display_name', ''));
    if v_email is null or length(v_name) not between 1 and 80 then
      raise exception 'INVALID_INPUT';
    end if;
    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (v_me, v_name, nullif(left(btrim(coalesce(v_meta ->> 'display_name_bn', '')), 80), ''),
            v_email, 'owner', v_invite.factory_id);
  else
    -- Somebody removed earlier comes back with a new code.
    insert into public.factory_members (profile_id, factory_id)
    values (v_me, v_invite.factory_id)
    on conflict (profile_id, factory_id) do update set removed_at = null, joined_at = clock_timestamp();
    update public.profiles p set factory_id = v_invite.factory_id where p.id = v_me;
  end if;

  update public.invite_codes c set used_by = v_me, used_at = now() where c.id = v_invite.id;

  return public.get_my_profile();
end;
$$;

create function public.switch_factory(factory_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_id uuid;
begin
  if v_me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();
  if public.get_my_role() is distinct from 'owner'::public.user_role then
    raise exception 'NOT_ALLOWED';
  end if;

  -- Another owner's factory looks like "not found".
  select m.factory_id into v_id
  from public.factory_members m
  where m.profile_id = v_me
    and m.factory_id = public.try_uuid(switch_factory.factory_id)
    and m.removed_at is null;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  update public.profiles p set factory_id = v_id where p.id = v_me;
  return public.get_my_profile();
end;
$$;

create function public.list_my_factories()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
begin
  if v_me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();
  if public.get_my_role() is distinct from 'owner'::public.user_role then
    raise exception 'NOT_ALLOWED';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', f.id,
        'name', f.name,
        'location', f.location,
        'plan', f.plan,
        'is_creator', m.is_creator,
        'current', f.id = p.factory_id
      )
      order by m.joined_at, f.name)
    from public.factory_members m
    join public.factories f on f.id = m.factory_id
    join public.profiles p on p.id = m.profile_id
    where m.profile_id = v_me and m.removed_at is null
  ), '[]'::jsonb);
end;
$$;

create function public.list_factory_owners()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['owner']::public.user_role[]);

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'display_name', p.display_name,
        'display_name_bn', p.display_name_bn,
        'email', p.email,
        'is_creator', m.is_creator
      )
      order by m.is_creator desc, p.display_name)
    from public.factory_members m
    join public.profiles p on p.id = m.profile_id
    where m.factory_id = public.my_factory_id() and m.removed_at is null and p.role = 'owner'
  ), '[]'::jsonb);
end;
$$;

-- Only the creator. The partner loses this factory at once; their account and
-- everything they did stay.
create function public.remove_factory_owner(person_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_factory uuid;
begin
  perform public.require_role(array['owner']::public.user_role[]);
  if person_id is null then
    raise exception 'INVALID_INPUT';
  end if;
  if not public.am_i_factory_creator() or person_id = (select auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  v_factory := public.my_factory_id();

  update public.factory_members m
  set removed_at = now()
  from public.profiles p
  where m.profile_id = person_id and p.id = m.profile_id and p.role = 'owner'
    and m.factory_id = v_factory and m.removed_at is null and not m.is_creator;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  update public.invite_codes c
  set expires_at = now()
  where c.created_by = person_id and c.factory_id = v_factory
    and c.used_at is null and c.expires_at > now();

  -- If they were looking at this factory, move them to another of theirs.
  update public.profiles p
  set factory_id = m.factory_id
  from (
    select x.factory_id from public.factory_members x
    where x.profile_id = person_id and x.removed_at is null
    order by x.joined_at limit 1
  ) m
  where p.id = person_id and p.factory_id = v_factory;

  return jsonb_build_object('id', person_id, 'removed', true);
end;
$$;

revoke all on function public.join_factory(text, text)        from public, anon;
revoke all on function public.switch_factory(text)            from public, anon;
revoke all on function public.list_my_factories()             from public, anon;
revoke all on function public.list_factory_owners()           from public, anon;
revoke all on function public.remove_factory_owner(uuid)      from public, anon;

grant execute on function public.join_factory(text, text)     to authenticated;
grant execute on function public.switch_factory(text)         to authenticated;
grant execute on function public.list_my_factories()          to authenticated;
grant execute on function public.list_factory_owners()        to authenticated;
grant execute on function public.remove_factory_owner(uuid)   to authenticated;

insert into public.applied_migrations (name, note) values
  ('20261215100000_many_factories_per_owner.sql', 'this file')
on conflict (name) do nothing;

commit;
