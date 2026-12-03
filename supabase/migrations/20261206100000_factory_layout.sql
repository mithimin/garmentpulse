-- =============================================================================
-- Migration 20261206100000: the factory layout, edited by hand (task GP-36)
-- =============================================================================
-- What this file does, in plain words:
--   1. FLOORS get their own table (a number from 1 to 99 and an optional name).
--   2. MACHINE TYPES get their own table (for example "Sewing").
--   3. Every machine can have a type.
--   4. The MANAGER adds, changes and removes floors, types and machines, and gives
--      or takes away a worker's machine. The OWNER may look but not change.
--      "Remove" only HIDES: the manager can bring the thing back. Deleting for
--      ever is a second step, only for a hidden thing, and a machine that was
--      ever reported can never be deleted.
--   5. A worker can see ALL the reports she ever made (her report history), also
--      those on a machine she does not have any more.
--
-- The floors and types of the machines that exist today are filled in here.
--
-- Contract: docs/api-contract.md sections 4.2, 4.3, 4.9 and 6.
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
--   * Row Level Security is on for every table, and apps never write tables.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Floors
-- -----------------------------------------------------------------------------
create table public.factory_floors (
  number     integer primary key check (number between 1 and 99),
  name       text check (name is null or length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now(),
  retired_at timestamptz                      -- set = removed (hidden)
);

alter table public.factory_floors enable row level security;
revoke all on public.factory_floors from anon, authenticated;

insert into public.factory_floors (number)
select distinct m.floor from public.machines m where m.floor is not null;

alter table public.machines
  add constraint machines_floor_fkey
  foreign key (floor) references public.factory_floors (number);


-- -----------------------------------------------------------------------------
-- 2. Machine types
-- -----------------------------------------------------------------------------
create table public.machine_types (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 40),
  name_bn    text check (name_bn is null or length(btrim(name_bn)) between 1 and 40),
  created_at timestamptz not null default now(),
  retired_at timestamptz                      -- set = removed (hidden)
);

-- The same name cannot be added twice (capitals do not count).
create unique index machine_types_name_once
  on public.machine_types (lower(btrim(name)));

alter table public.machine_types enable row level security;
revoke all on public.machine_types from anon, authenticated;


-- -----------------------------------------------------------------------------
-- 3. Machines: a type, and "removed" (the column is called retired_at)
-- -----------------------------------------------------------------------------
alter table public.machines
  add column type_id       uuid references public.machine_types (id),
  add column retired_at    timestamptz,
  -- Where a removed machine stood, so it can go back there.
  add column retired_floor integer references public.factory_floors (number),
  add column retired_seat  text;

-- A removed machine stands nowhere, so its seat is free for another machine.
alter table public.machines
  add constraint machines_retired_has_no_place
  check (retired_at is null or (seat is null and floor is null));
alter table public.machines
  add constraint machines_shown_has_no_old_place
  check (retired_at is not null or (retired_floor is null and retired_seat is null));

-- Today's machines are named like "Sewing machine 14": the first part is the type.
insert into public.machine_types (name)
select distinct substring(m.name from '^(.*) machine [0-9]+$')
from public.machines m
where m.name ~ '^.+ machine [0-9]+$';

update public.machines m
set type_id = t.id
from public.machine_types t
where m.type_id is null
  and lower(t.name) = lower(substring(m.name from '^(.*) machine [0-9]+$'));


-- -----------------------------------------------------------------------------
-- 4. Retired machines leave the lists and the map
-- -----------------------------------------------------------------------------
create or replace function public.refresh_machine_state(p_machine_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_machine_id is null then
    return;
  end if;
  if not exists (
    select 1 from public.machines m where m.id = p_machine_id and m.retired_at is null
  ) then
    return;
  end if;

  insert into public.machine_states (machine_id, state)
  values (p_machine_id, public.compute_machine_state(p_machine_id))
  on conflict (machine_id) do update
    set state = excluded.state
    where public.machine_states.state is distinct from excluded.state;
end;
$$;

create or replace function public.list_machines()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['worker', 'manager']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', m.id, 'name', m.name, 'name_bn', m.name_bn,
          'code', m.code, 'seat', m.seat, 'floor', m.floor
        )
        order by m.name
      ),
      '[]'::jsonb
    )
    from public.machines m
    where m.retired_at is null
  );
end;
$$;

create or replace function public.list_free_machines()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', m.id, 'name', m.name, 'name_bn', m.name_bn,
          'code', m.code, 'seat', m.seat, 'floor', m.floor
        )
        order by m.name
      ),
      '[]'::jsonb
    )
    from public.machines m
    where m.retired_at is null
      and not exists (select 1 from public.profiles p where p.machine_id = m.id)
      and not exists (
        select 1 from public.invite_codes c
        where c.machine_id = m.id and c.used_at is null and c.expires_at > now()
      )
  );
end;
$$;

-- As in 20261204100000, but a retired machine is "not found", and the machine row
-- is locked so it cannot be retired or given away at the same moment.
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
  if v_wanted not in ('manager', 'worker', 'technician') then
    raise exception 'INVALID_INPUT';
  end if;

  if not (
    (v_caller = 'owner'   and v_wanted = 'manager')
    or (v_caller = 'manager' and v_wanted in ('worker', 'technician'))
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_wanted = 'worker' then
    v_machine_id := public.try_uuid(create_invite_code.machine_id);
    perform 1 from public.machines m
    where m.id = v_machine_id and m.retired_at is null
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


-- -----------------------------------------------------------------------------
-- 5. The answers, in the shapes of docs/api-contract.md section 3
-- -----------------------------------------------------------------------------
create function public.floor_json(p_floor public.factory_floors)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'number', p_floor.number,
    'name', p_floor.name,
    'machine_count', (
      select count(*) from public.machines m
      where m.floor = p_floor.number and m.retired_at is null
    )
  );
$$;

create function public.machine_type_json(p_type public.machine_types)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_type.id,
    'name', p_type.name,
    'name_bn', p_type.name_bn,
    'machine_count', (
      select count(*) from public.machines m
      where m.type_id = p_type.id and m.retired_at is null
    )
  );
$$;

create function public.factory_machine_json(p_machine public.machines)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_machine.id,
    'name', p_machine.name,
    'name_bn', p_machine.name_bn,
    'code', p_machine.code,
    'seat', p_machine.seat,
    'floor', p_machine.floor,
    'type', (
      select jsonb_build_object('id', t.id, 'name', t.name, 'name_bn', t.name_bn)
      from public.machine_types t
      where t.id = p_machine.type_id
    ),
    'worker', (
      select public.person_json(p.id)
      from public.profiles p
      where p.machine_id = p_machine.id
    ),
    'code_waiting', exists (
      select 1 from public.invite_codes c
      where c.machine_id = p_machine.id and c.used_at is null and c.expires_at > now()
    )
  );
$$;

create function public.factory_worker_json(p_profile public.profiles)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_profile.id,
    'display_name', p_profile.display_name,
    'display_name_bn', p_profile.display_name_bn,
    'machine', (
      select jsonb_build_object(
        'id', m.id, 'name', m.name, 'name_bn', m.name_bn,
        'code', m.code, 'seat', m.seat, 'floor', m.floor
      )
      from public.machines m
      where m.id = p_profile.machine_id
    )
  );
$$;

revoke all on function public.floor_json(public.factory_floors) from public, anon, authenticated;
revoke all on function public.machine_type_json(public.machine_types) from public, anon, authenticated;
revoke all on function public.factory_machine_json(public.machines) from public, anon, authenticated;
revoke all on function public.factory_worker_json(public.profiles) from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- 6. Floors: list (manager, owner); add, rename, remove (manager)
-- -----------------------------------------------------------------------------
create function public.list_floors()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(jsonb_agg(public.floor_json(f) order by f.number), '[]'::jsonb)
    from public.factory_floors f
    where f.retired_at is null
  );
end;
$$;

create function public.add_floor(floor_number integer, name text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := nullif(btrim(coalesce(add_floor.name, '')), '');
  v_floor public.factory_floors;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  if add_floor.floor_number is null
     or add_floor.floor_number not between 1 and 99
     or length(v_name) > 40 then
    raise exception 'INVALID_INPUT';
  end if;

  insert into public.factory_floors (number, name)
  values (add_floor.floor_number, v_name)
  on conflict do nothing
  returning * into v_floor;
  if not found then
    raise exception 'NAME_TAKEN';
  end if;

  return public.floor_json(v_floor);
end;
$$;

create function public.rename_floor(floor_number integer, name text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name  text := nullif(btrim(coalesce(rename_floor.name, '')), '');
  v_floor public.factory_floors;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  if length(v_name) > 40 then
    raise exception 'INVALID_INPUT';
  end if;

  update public.factory_floors f
  set name = v_name
  where f.number = rename_floor.floor_number and f.retired_at is null
  returning * into v_floor;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.floor_json(v_floor);
end;
$$;

-- Remove = hide. The floor can be brought back.
create function public.remove_floor(floor_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.factory_floors f
  where f.number = remove_floor.floor_number and f.retired_at is null
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (select 1 from public.machines m where m.floor = remove_floor.floor_number) then
    raise exception 'FLOOR_NOT_EMPTY';
  end if;

  update public.factory_floors f set retired_at = now()
  where f.number = remove_floor.floor_number;
  return jsonb_build_object('number', remove_floor.floor_number);
end;
$$;

create function public.list_removed_floors()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(jsonb_agg(public.floor_json(f) order by f.number), '[]'::jsonb)
    from public.factory_floors f
    where f.retired_at is not null
  );
end;
$$;

create function public.restore_floor(floor_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_floor public.factory_floors;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  update public.factory_floors f set retired_at = null
  where f.number = restore_floor.floor_number and f.retired_at is not null
  returning * into v_floor;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.floor_json(v_floor);
end;
$$;

-- Delete for ever: only a removed floor that no machine (shown or removed) belongs to.
create function public.delete_floor(floor_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_floor public.factory_floors;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  select * into v_floor from public.factory_floors f
  where f.number = delete_floor.floor_number
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_floor.retired_at is null then
    raise exception 'NOT_REMOVED';
  end if;

  if exists (
    select 1 from public.machines m
    where m.floor = v_floor.number or m.retired_floor = v_floor.number
  ) then
    raise exception 'FLOOR_NOT_EMPTY';
  end if;

  delete from public.factory_floors f where f.number = v_floor.number;
  return jsonb_build_object('number', v_floor.number);
end;
$$;


-- -----------------------------------------------------------------------------
-- 7. Machine types: list (manager, owner); add, rename, remove (manager)
-- -----------------------------------------------------------------------------
create function public.list_machine_types()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(jsonb_agg(public.machine_type_json(t) order by t.name), '[]'::jsonb)
    from public.machine_types t
    where t.retired_at is null
  );
end;
$$;

create function public.add_machine_type(name text, name_bn text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name    text := btrim(coalesce(add_machine_type.name, ''));
  v_name_bn text := nullif(btrim(coalesce(add_machine_type.name_bn, '')), '');
  v_type    public.machine_types;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  if length(v_name) not between 1 and 40 or length(v_name_bn) > 40 then
    raise exception 'INVALID_INPUT';
  end if;

  begin
    insert into public.machine_types (name, name_bn)
    values (v_name, v_name_bn)
    returning * into v_type;
  exception when unique_violation then
    raise exception 'NAME_TAKEN';
  end;

  return public.machine_type_json(v_type);
end;
$$;

create function public.rename_machine_type(
  machine_type_id text,
  name            text,
  name_bn         text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name    text := btrim(coalesce(rename_machine_type.name, ''));
  v_name_bn text := nullif(btrim(coalesce(rename_machine_type.name_bn, '')), '');
  v_type    public.machine_types;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  if length(v_name) not between 1 and 40 or length(v_name_bn) > 40 then
    raise exception 'INVALID_INPUT';
  end if;

  begin
    update public.machine_types t
    set name = v_name, name_bn = v_name_bn
    where t.id = public.try_uuid(rename_machine_type.machine_type_id)
      and t.retired_at is null
    returning * into v_type;
  exception when unique_violation then
    raise exception 'NAME_TAKEN';
  end;
  if v_type.id is null then
    raise exception 'NOT_FOUND';
  end if;

  return public.machine_type_json(v_type);
end;
$$;

-- Remove = hide. The type can be brought back.
create function public.remove_machine_type(machine_type_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := public.try_uuid(remove_machine_type.machine_type_id);
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.machine_types t where t.id = v_id and t.retired_at is null for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (
    select 1 from public.machines m where m.type_id = v_id and m.retired_at is null
  ) then
    raise exception 'MACHINE_TYPE_IN_USE';
  end if;

  update public.machine_types t set retired_at = now() where t.id = v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

create function public.list_removed_machine_types()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(jsonb_agg(public.machine_type_json(t) order by t.name), '[]'::jsonb)
    from public.machine_types t
    where t.retired_at is not null
  );
end;
$$;

create function public.restore_machine_type(machine_type_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.machine_types;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  update public.machine_types t set retired_at = null
  where t.id = public.try_uuid(restore_machine_type.machine_type_id)
    and t.retired_at is not null
  returning * into v_type;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.machine_type_json(v_type);
end;
$$;

-- Delete for ever: only a removed type that no machine (shown or removed) has.
create function public.delete_machine_type(machine_type_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.machine_types;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  select * into v_type from public.machine_types t
  where t.id = public.try_uuid(delete_machine_type.machine_type_id)
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_type.retired_at is null then
    raise exception 'NOT_REMOVED';
  end if;

  if exists (select 1 from public.machines m where m.type_id = v_type.id) then
    raise exception 'MACHINE_TYPE_IN_USE';
  end if;

  delete from public.machine_types t where t.id = v_type.id;
  return jsonb_build_object('id', v_type.id);
end;
$$;


-- -----------------------------------------------------------------------------
-- 8. Machines: list (manager, owner); add, change, remove (manager)
-- -----------------------------------------------------------------------------
create function public.list_factory_machines()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(jsonb_agg(public.factory_machine_json(m) order by m.name), '[]'::jsonb)
    from public.machines m
    where m.retired_at is null
  );
end;
$$;

-- One place that checks and saves a machine, for both "add" and "change".
-- p_id is null for a new machine. Nobody can call it directly.
create function public.save_machine(
  p_id      uuid,
  p_name    text,
  p_type    text,
  p_floor   integer,
  p_code    text,
  p_seat    text,
  p_name_bn text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name       text := btrim(coalesce(p_name, ''));
  v_name_bn    text := nullif(btrim(coalesce(p_name_bn, '')), '');
  v_code       text := nullif(upper(btrim(coalesce(p_code, ''))), '');
  v_seat       text := nullif(upper(btrim(coalesce(p_seat, ''))), '');
  v_type       uuid := public.try_uuid(p_type);
  v_machine    public.machines;
  v_constraint text;
begin
  if length(v_name) not between 1 and 80
     or length(v_name_bn) > 80
     or p_floor is null
     or (v_code is not null and v_code !~ '^[A-Z0-9][A-Z0-9-]{0,19}$')
     or (v_seat is not null and v_seat !~ '^[A-Z][1-9][0-9]?$') then
    raise exception 'INVALID_INPUT';
  end if;

  -- The type and the floor must be shown ones. Locked, so they cannot be removed
  -- at the same moment.
  perform 1 from public.machine_types t where t.id = v_type and t.retired_at is null for share;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  perform 1 from public.factory_floors f where f.number = p_floor and f.retired_at is null for share;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- Names and codes are unique, also against retired machines (capitals do not count).
  if exists (
    select 1 from public.machines m
    where m.id is distinct from p_id
      and (lower(m.name) = lower(v_name) or m.code = v_code)
  ) then
    raise exception 'NAME_TAKEN';
  end if;
  if v_seat is not null and exists (
    select 1 from public.machines m
    where m.id is distinct from p_id and m.floor = p_floor and m.seat = v_seat
  ) then
    raise exception 'SEAT_TAKEN';
  end if;

  begin
    if p_id is null then
      insert into public.machines (name, name_bn, type_id, floor, code, seat)
      values (v_name, v_name_bn, v_type, p_floor, v_code, v_seat)
      returning * into v_machine;
    else
      update public.machines m
      set name = v_name, name_bn = v_name_bn, type_id = v_type,
          floor = p_floor, code = v_code, seat = v_seat
      where m.id = p_id
      returning * into v_machine;
    end if;
  exception when unique_violation then
    -- Somebody else took it a moment ago.
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'machines_floor_seat_key' then
      raise exception 'SEAT_TAKEN';
    end if;
    raise exception 'NAME_TAKEN';
  end;

  return public.factory_machine_json(v_machine);
end;
$$;

revoke all on function public.save_machine(uuid, text, text, integer, text, text, text)
  from public, anon, authenticated;

create function public.add_machine(
  name            text,
  machine_type_id text,
  floor_number    integer,
  code            text default null,
  seat            text default null,
  name_bn         text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager']::public.user_role[]);
  return public.save_machine(
    null, add_machine.name, add_machine.machine_type_id, add_machine.floor_number,
    add_machine.code, add_machine.seat, add_machine.name_bn
  );
end;
$$;

create function public.update_machine(
  machine_id      text,
  name            text,
  machine_type_id text,
  floor_number    integer,
  code            text default null,
  seat            text default null,
  name_bn         text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := public.try_uuid(update_machine.machine_id);
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.machines m where m.id = v_id and m.retired_at is null for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.save_machine(
    v_id, update_machine.name, update_machine.machine_type_id, update_machine.floor_number,
    update_machine.code, update_machine.seat, update_machine.name_bn
  );
end;
$$;

-- Remove = hide. Nothing is deleted, and the manager can bring it back.
create function public.remove_machine(machine_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := public.try_uuid(remove_machine.machine_id);
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.machines m where m.id = v_id and m.retired_at is null for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (
    select 1 from public.reports r where r.machine_id = v_id and r.status <> 'resolved'
  ) then
    raise exception 'MACHINE_HAS_OPEN_REPORT';
  end if;

  -- An expired, unused code lets go of the machine.
  update public.invite_codes c
  set machine_id = null
  where c.machine_id = v_id and c.used_at is null and c.expires_at <= now();

  if exists (select 1 from public.profiles p where p.machine_id = v_id)
     or exists (
       select 1 from public.invite_codes c where c.machine_id = v_id and c.used_at is null
     ) then
    raise exception 'MACHINE_TAKEN';
  end if;

  update public.machines m
  set retired_at = now(), retired_floor = m.floor, retired_seat = m.seat,
      floor = null, seat = null
  where m.id = v_id;
  delete from public.machine_states s where s.machine_id = v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

-- The removed machines, each with the place it had.
create function public.list_removed_machines()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(
      jsonb_agg(
        public.factory_machine_json(m) || jsonb_build_object(
          'floor', m.retired_floor,
          'seat', m.retired_seat,
          'removed_at', m.retired_at,
          'has_history', exists (select 1 from public.reports r where r.machine_id = m.id)
        )
        order by m.name
      ),
      '[]'::jsonb
    )
    from public.machines m
    where m.retired_at is not null
  );
end;
$$;

-- Bring a removed machine back: to its old floor and seat. If another machine has
-- the seat now, it comes back with no seat. A removed floor or type that it needs
-- comes back with it.
create function public.restore_machine(machine_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_machine public.machines;
  v_seat    text;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  select * into v_machine from public.machines m
  where m.id = public.try_uuid(restore_machine.machine_id) and m.retired_at is not null
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  update public.factory_floors f set retired_at = null
  where f.number = v_machine.retired_floor and f.retired_at is not null;
  update public.machine_types t set retired_at = null
  where t.id = v_machine.type_id and t.retired_at is not null;

  v_seat := v_machine.retired_seat;
  if exists (
    select 1 from public.machines m
    where m.floor = v_machine.retired_floor and m.seat = v_seat
  ) then
    v_seat := null;
  end if;

  begin
    update public.machines m
    set retired_at = null, floor = v_machine.retired_floor, seat = v_seat,
        retired_floor = null, retired_seat = null
    where m.id = v_machine.id;
  exception when unique_violation then
    -- Somebody took the seat a moment ago.
    update public.machines m
    set retired_at = null, floor = v_machine.retired_floor, seat = null,
        retired_floor = null, retired_seat = null
    where m.id = v_machine.id;
  end;
  perform public.refresh_machine_state(v_machine.id);

  select * into v_machine from public.machines m where m.id = v_machine.id;
  return public.factory_machine_json(v_machine);
end;
$$;

-- Delete for ever: only a removed machine that was never reported.
create function public.delete_machine(machine_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_machine public.machines;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  select * into v_machine from public.machines m
  where m.id = public.try_uuid(delete_machine.machine_id)
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_machine.retired_at is null then
    raise exception 'NOT_REMOVED';
  end if;
  if exists (select 1 from public.reports r where r.machine_id = v_machine.id) then
    raise exception 'MACHINE_HAS_HISTORY';
  end if;

  delete from public.machines m where m.id = v_machine.id;
  return jsonb_build_object('id', v_machine.id);
end;
$$;


-- -----------------------------------------------------------------------------
-- 9. Workers and their machines
-- -----------------------------------------------------------------------------
create function public.list_workers()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);
  return (
    select coalesce(
      jsonb_agg(public.factory_worker_json(p) order by p.display_name, p.id), '[]'::jsonb
    )
    from public.profiles p
    where p.role = 'worker'
  );
end;
$$;

-- machine_id left empty takes the worker's machine away.
create function public.set_worker_machine(worker_id text, machine_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker_id  uuid := public.try_uuid(set_worker_machine.worker_id);
  v_machine_id uuid := public.try_uuid(set_worker_machine.machine_id);
  v_worker     public.profiles;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.profiles p where p.id = v_worker_id and p.role = 'worker' for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if set_worker_machine.machine_id is not null then
    perform 1 from public.machines m
    where m.id = v_machine_id and m.retired_at is null
    for update;
    if not found then
      raise exception 'NOT_FOUND';
    end if;

    if exists (
         select 1 from public.profiles p
         where p.machine_id = v_machine_id and p.id <> v_worker_id
       )
       or exists (
         select 1 from public.invite_codes c
         where c.machine_id = v_machine_id and c.used_at is null and c.expires_at > now()
       ) then
      raise exception 'MACHINE_TAKEN';
    end if;
  end if;

  begin
    update public.profiles p
    set machine_id = v_machine_id
    where p.id = v_worker_id
    returning * into v_worker;
  exception when unique_violation then
    raise exception 'MACHINE_TAKEN';
  end;

  return public.factory_worker_json(v_worker);
end;
$$;


-- -----------------------------------------------------------------------------
-- 10. A worker's report history: every report she made, on any machine
-- -----------------------------------------------------------------------------
-- list_my_reports() stays as it is (only her current machine).
create function public.list_my_report_history()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['worker']::public.user_role[]);
  return (
    select coalesce(jsonb_agg(public.report_json(r) order by r.created_at desc), '[]'::jsonb)
    from public.reports r
    where r.reported_by = (select auth.uid())
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 11. Who may call the new functions: logged-in people (the role is checked inside)
-- -----------------------------------------------------------------------------
do $$
declare
  v_signature text;
begin
  foreach v_signature in array array[
    'list_floors()',
    'add_floor(integer, text)',
    'rename_floor(integer, text)',
    'remove_floor(integer)',
    'list_removed_floors()',
    'restore_floor(integer)',
    'delete_floor(integer)',
    'list_machine_types()',
    'add_machine_type(text, text)',
    'rename_machine_type(text, text, text)',
    'remove_machine_type(text)',
    'list_removed_machine_types()',
    'restore_machine_type(text)',
    'delete_machine_type(text)',
    'list_factory_machines()',
    'add_machine(text, text, integer, text, text, text)',
    'update_machine(text, text, text, integer, text, text, text)',
    'remove_machine(text)',
    'list_removed_machines()',
    'restore_machine(text)',
    'delete_machine(text)',
    'list_workers()',
    'set_worker_machine(text, text)',
    'list_my_report_history()'
  ]
  loop
    execute format('revoke all on function public.%s from public, anon', v_signature);
    execute format('grant execute on function public.%s to authenticated', v_signature);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- 12. Write it in the notebook of run files (migration 20261128100000), if present
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.applied_migrations') is not null then
    insert into public.applied_migrations (name, note) values
      ('20261205100000_list_my_reports_own_machine.sql', 'run by hand before 20261206100000'),
      ('20261206100000_factory_layout.sql', 'this file')
    on conflict (name) do nothing;
  end if;
end;
$$;
