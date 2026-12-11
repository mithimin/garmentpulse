-- =============================================================================
-- Migration 20261211100000: many factories in one system (task GP-67)
-- =============================================================================
-- What this file does, in plain words:
--   Until now the whole database belonged to one factory. From now on many
--   factories share it, and each one sees only its own things.
--
--     1. A new table, factories, holds one row per factory.
--     2. Everything that exists today goes into the FIRST factory. Nothing is
--        deleted and nothing else changes.
--     3. Every table with factory information gets a factory_id column.
--        (applied_migrations is only the team's notebook of run files, so it
--        has none.)
--     4. Names that had to be unique everywhere now only have to be unique inside
--        one factory (machine names, floor numbers, part names, ...).
--     5. The database itself refuses to link a row of one factory to a row of
--        another (for example a report of factory A about a machine of B).
--     6. Every read rule and every function only looks inside the caller's own
--        factory. Something of another factory is answered with NOT_FOUND, as if
--        it did not exist.
--
-- Contract: docs/api-contract.md sections 2.8 and 3.
-- Never edit an old migration. Add a NEW file for every change.
-- =============================================================================

begin;


-- -----------------------------------------------------------------------------
-- 1. Factories, and the first one
-- -----------------------------------------------------------------------------
create table public.factories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.factories enable row level security;
revoke all on public.factories from anon, authenticated;

-- The first factory always has this id, so the test files can name it.
insert into public.factories (id, name)
values ('00000000-0000-4000-8000-000000000001', 'First factory');


-- -----------------------------------------------------------------------------
-- 2. factory_id on every table
-- -----------------------------------------------------------------------------
-- Adding a column with a fixed default fills every old row WITHOUT "updating" it,
-- so no report gets a new "last changed" time.
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'profiles', 'machines', 'reports', 'invite_codes', 'approved_accounts',
    'machine_states', 'expenses', 'expense_settings', 'part_types', 'part_limits',
    'factory_floors', 'machine_types', 'assistant_usage'
  ]
  loop
    execute format(
      'alter table public.%I add column factory_id uuid not null '
      'default ''00000000-0000-4000-8000-000000000001'' '
      'references public.factories (id)', v_table);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Which factory is meant?
-- -----------------------------------------------------------------------------
-- The factory of the logged-in person. Empty when nobody is logged in, and an
-- empty value never matches anything, so such a person sees nothing.
create function public.my_factory_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.factory_id from public.profiles p where p.id = (select auth.uid());
$$;

revoke all on function public.my_factory_id() from public, anon;
grant execute on function public.my_factory_id() to authenticated;

-- The factory a NEW row goes into: the caller's own. When a person runs SQL by
-- hand (no login) it is the only factory, if there is exactly one. With two or
-- more it stays empty and the insert is refused: say which factory.
create function public.default_factory_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.my_factory_id(),
    (select f.id from public.factories f
     where (select count(*) from public.factories) = 1)
  );
$$;

revoke all on function public.default_factory_id() from public, anon, authenticated;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'profiles', 'machines', 'reports', 'invite_codes', 'approved_accounts',
    'machine_states', 'expenses', 'expense_settings', 'part_types', 'part_limits',
    'factory_floors', 'machine_types', 'assistant_usage'
  ]
  loop
    execute format(
      'alter table public.%I alter column factory_id set default public.default_factory_id()',
      v_table);
    execute format('create index %I on public.%I (factory_id)', v_table || '_factory_idx', v_table);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- 4. Unique inside one factory, not everywhere
-- -----------------------------------------------------------------------------
alter table public.machines
  drop constraint machines_floor_fkey,
  drop constraint machines_retired_floor_fkey,
  drop constraint machines_name_key,
  drop constraint machines_code_key,
  drop constraint machines_floor_seat_key;

alter table public.factory_floors
  drop constraint factory_floors_pkey,
  add primary key (factory_id, number);

alter table public.machines
  add constraint machines_name_key unique (factory_id, name),
  add constraint machines_code_key unique (factory_id, code),
  add constraint machines_floor_seat_key unique (factory_id, floor, seat),
  add constraint machines_floor_fkey
    foreign key (factory_id, floor) references public.factory_floors (factory_id, number),
  add constraint machines_retired_floor_fkey
    foreign key (factory_id, retired_floor) references public.factory_floors (factory_id, number);

drop index public.machine_types_name_once;
create unique index machine_types_name_once
  on public.machine_types (factory_id, lower(btrim(name)));

drop index public.part_types_name_key;
create unique index part_types_name_key
  on public.part_types (factory_id, lower(trim(name)));

-- The old single expense limit: one row per factory instead of one row in all.
alter table public.expense_settings
  drop column only_row,
  add primary key (factory_id);


-- -----------------------------------------------------------------------------
-- 5. A row may only point at rows of its own factory
-- -----------------------------------------------------------------------------
-- A second guard behind the functions: even a mistake in a function cannot mix
-- two factories.
alter table public.profiles      add constraint profiles_id_factory_key      unique (id, factory_id);
alter table public.machines      add constraint machines_id_factory_key      unique (id, factory_id);
alter table public.reports       add constraint reports_id_factory_key       unique (id, factory_id);
alter table public.machine_types add constraint machine_types_id_factory_key unique (id, factory_id);
alter table public.part_types    add constraint part_types_id_factory_key    unique (id, factory_id);

alter table public.profiles
  drop constraint profiles_machine_id_fkey,
  add constraint profiles_machine_id_fkey
    foreign key (machine_id, factory_id) references public.machines (id, factory_id)
    on delete set null (machine_id);

alter table public.invite_codes
  drop constraint invite_codes_machine_id_fkey,
  add constraint invite_codes_machine_id_fkey
    foreign key (machine_id, factory_id) references public.machines (id, factory_id)
    on delete set null (machine_id),
  drop constraint invite_codes_used_by_fkey,
  add constraint invite_codes_used_by_fkey
    foreign key (used_by, factory_id) references public.profiles (id, factory_id)
    on delete set null (used_by),
  add constraint invite_codes_maker_same_factory
    foreign key (created_by, factory_id) references public.profiles (id, factory_id);

alter table public.machines
  add constraint machines_type_same_factory
    foreign key (type_id, factory_id) references public.machine_types (id, factory_id);

alter table public.machine_states
  add constraint machine_states_same_factory
    foreign key (machine_id, factory_id) references public.machines (id, factory_id)
    on delete cascade;

alter table public.reports
  add constraint reports_machine_same_factory
    foreign key (machine_id, factory_id) references public.machines (id, factory_id),
  add constraint reports_reporter_same_factory
    foreign key (reported_by, factory_id) references public.profiles (id, factory_id),
  add constraint reports_technician_same_factory
    foreign key (technician_id, factory_id) references public.profiles (id, factory_id);

alter table public.expenses
  add constraint expenses_report_same_factory
    foreign key (report_id, factory_id) references public.reports (id, factory_id),
  add constraint expenses_technician_same_factory
    foreign key (technician_id, factory_id) references public.profiles (id, factory_id),
  add constraint expenses_part_same_factory
    foreign key (part_type_id, factory_id) references public.part_types (id, factory_id),
  add constraint expenses_decider_same_factory
    foreign key (decided_by, factory_id) references public.profiles (id, factory_id),
  add constraint expenses_recorder_same_factory
    foreign key (recorded_by, factory_id) references public.profiles (id, factory_id);

alter table public.part_types
  add constraint part_types_maker_same_factory
    foreign key (created_by, factory_id) references public.profiles (id, factory_id);

alter table public.part_limits
  add constraint part_limits_part_same_factory
    foreign key (part_type_id, factory_id) references public.part_types (id, factory_id),
  add constraint part_limits_setter_same_factory
    foreign key (set_by, factory_id) references public.profiles (id, factory_id);

alter table public.assistant_usage
  add constraint assistant_usage_same_factory
    foreign key (profile_id, factory_id) references public.profiles (id, factory_id)
    on delete cascade;


-- -----------------------------------------------------------------------------
-- 6. A new factory starts with the five part types
-- -----------------------------------------------------------------------------
create function public.factories_add_part_types()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.part_types (name, factory_id)
  select v.name, new.id
  from (values
    ('Needles'), ('Motor belt'), ('Heating plate'), ('Heating wire'), ('Other parts')
  ) as v (name);
  return null;
end;
$$;

revoke all on function public.factories_add_part_types() from public, anon, authenticated;

create trigger factories_add_part_types
  after insert on public.factories
  for each row execute function public.factories_add_part_types();


-- -----------------------------------------------------------------------------
-- 7. Row Level Security: the lock on each row now checks the factory first
-- -----------------------------------------------------------------------------
drop policy reports_select_by_role on public.reports;
create policy reports_select_by_role
  on public.reports
  for select
  to authenticated
  using (
    factory_id = (select public.my_factory_id())
    and (
      reported_by      = (select auth.uid())
      or technician_id = (select auth.uid())
      or (select public.get_my_role()) in ('manager', 'owner')
    )
  );

drop policy expenses_select_by_role on public.expenses;
create policy expenses_select_by_role
  on public.expenses
  for select
  to authenticated
  using (
    factory_id = (select public.my_factory_id())
    and (
      technician_id = (select auth.uid())
      or (select public.get_my_role()) in ('manager', 'owner')
    )
  );

drop policy machine_states_select_everyone on public.machine_states;
create policy machine_states_select_own_factory
  on public.machine_states
  for select
  to authenticated
  using (factory_id = (select public.my_factory_id()));

-- Old repair cost photos: the first part of a file's path is the id of the
-- technician who uploaded it. A manager or owner may only open the photos of
-- people in their own factory.
create function public.is_in_my_factory(person_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id::text = person_id and p.factory_id = public.my_factory_id()
  );
$$;

revoke all on function public.is_in_my_factory(text) from public, anon;
grant execute on function public.is_in_my_factory(text) to authenticated;

drop policy expense_photos_read_by_role on storage.objects;
create policy expense_photos_read_by_role
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'expense-photos'
    and (
      (
        (select public.get_my_role()) in ('manager', 'owner')
        and public.is_in_my_factory(split_part(name, '/', 1))
      )
      or (
        (select public.get_my_role()) = 'technician'
        and split_part(name, '/', 1) = (select auth.uid())::text
      )
    )
  );


-- -----------------------------------------------------------------------------
-- 8. Every function that looks things up, now inside the caller's factory only
-- -----------------------------------------------------------------------------
-- Same names, inputs and error codes as before. Replacing a function keeps who
-- may call it. Functions not listed here only touch the caller's own rows, or a
-- row that a listed function already checked.

create or replace function public.list_reports(status text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status public.report_status;
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);

  if list_reports.status is not null then
    begin
      v_status := list_reports.status::public.report_status;
    exception when others then
      raise exception 'INVALID_INPUT';
    end;
  end if;

  return (
    select coalesce(
      jsonb_agg(public.report_json(r) order by r.created_at desc),
      '[]'::jsonb
    )
    from public.reports r
    where r.factory_id = public.my_factory_id()
      and (v_status is null or r.status = v_status)
  );
end;
$$;

create or replace function public.get_owner_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['owner']::public.user_role[]);

  return (
    select jsonb_build_object(
      'waiting',     count(*) filter (where r.status = 'waiting'),
      'in_progress', count(*) filter (where r.status = 'in_progress'),
      'resolved',    count(*) filter (where r.status = 'resolved')
    )
    from public.reports r
    where r.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.get_report(report_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role    public.user_role;
  v_report  public.reports;
  v_can_see boolean;
begin
  v_role := public.require_role(
    array['worker', 'technician', 'manager', 'owner']::public.user_role[]
  );

  select * into v_report
  from public.reports r
  where r.id = public.try_uuid(get_report.report_id)
    and r.factory_id = public.my_factory_id();

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- Always a clear true or false. An empty technician (still in the queue)
  -- counts as "not this person".
  v_can_see := v_role in ('manager', 'owner')
               or v_report.reported_by = (select auth.uid())
               or coalesce(v_report.technician_id = (select auth.uid()), false);

  if not v_can_see then
    raise exception 'NOT_FOUND';
  end if;

  return public.report_json(v_report);
end;
$$;

create or replace function public.assign_technician(report_id text, technician_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report_id     uuid;
  v_technician_id uuid;
  v_report        public.reports;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  v_report_id     := public.try_uuid(assign_technician.report_id);
  v_technician_id := public.try_uuid(assign_technician.technician_id);

  -- Lock the report row while we work on it.
  select * into v_report
  from public.reports r
  where r.id = v_report_id and r.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- The chosen person must really be a technician.
  if v_technician_id is null
     or not exists (
       select 1 from public.profiles p
       where p.id = v_technician_id and p.role = 'technician'
         and p.factory_id = public.my_factory_id()
     ) then
    raise exception 'NOT_FOUND';
  end if;

  if v_report.status = 'resolved' then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;

  if v_report.technician_id is not null then
    raise exception 'REPORT_ALREADY_ASSIGNED';
  end if;

  if exists (
    select 1 from public.reports r
    where r.technician_id = v_technician_id and r.status <> 'resolved'
  ) then
    raise exception 'TECHNICIAN_BUSY';
  end if;

  begin
    update public.reports r
    set technician_id = v_technician_id
    where r.id = v_report.id
    returning * into v_report;
  exception when unique_violation then
    -- Someone else assigned this technician a moment earlier.
    raise exception 'TECHNICIAN_BUSY';
  end;

  return public.report_json(v_report);
end;
$$;

create or replace function public.accept_job(report_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.reports;
begin
  perform public.require_role(array['technician']::public.user_role[]);

  select * into v_report
  from public.reports r
  where r.id = public.try_uuid(accept_job.report_id)
    and r.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- Not assigned to this technician (assigned to someone else, or to nobody).
  if v_report.technician_id is distinct from (select auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_report.accepted_at is not null then
    raise exception 'JOB_ALREADY_ACCEPTED';
  end if;

  update public.reports r
  set accepted_at = now()
  where r.id = v_report.id
  returning * into v_report;

  return public.report_json(v_report);
end;
$$;

create or replace function public.update_job_status(report_id text, status text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new    public.report_status;
  v_report public.reports;
begin
  perform public.require_role(array['technician']::public.user_role[]);

  if update_job_status.status is null
     or update_job_status.status not in ('in_progress', 'resolved') then
    raise exception 'INVALID_INPUT';
  end if;
  v_new := update_job_status.status::public.report_status;

  select * into v_report
  from public.reports r
  where r.id = public.try_uuid(update_job_status.report_id)
    and r.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_report.technician_id is distinct from (select auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;

  if v_report.accepted_at is null then
    raise exception 'JOB_NOT_ACCEPTED';
  end if;

  -- Forward only. The enum order is: waiting < in_progress < resolved.
  if v_new <= v_report.status then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;

  update public.reports r
  set status = v_new
  where r.id = v_report.id
  returning * into v_report;

  return public.report_json(v_report);
end;
$$;

create or replace function public.create_report(machine_id text, description text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_machine_id  uuid;
  v_own_machine uuid;
  v_description text;
  v_report      public.reports;
begin
  perform public.require_role(array['worker']::public.user_role[]);

  v_description := trim(coalesce(create_report.description, ''));
  if length(v_description) not between 1 and 500 then
    raise exception 'INVALID_INPUT';
  end if;

  v_machine_id := public.try_uuid(create_report.machine_id);
  if v_machine_id is null
     or not exists (select 1 from public.machines m where m.id = v_machine_id and m.factory_id = public.my_factory_id()) then
    raise exception 'NOT_FOUND';
  end if;

  -- Only my own machine. No machine assigned to me means I may report nothing.
  select p.machine_id into v_own_machine
  from public.profiles p
  where p.id = (select auth.uid());
  if v_own_machine is null or v_own_machine <> v_machine_id then
    raise exception 'NOT_ALLOWED';
  end if;

  insert into public.reports (machine_id, reported_by, description)
  values (v_machine_id, (select auth.uid()), v_description)
  returning * into v_report;

  return public.report_json(v_report);
end;
$$;

create or replace function public.list_technicians()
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
          'id', p.id,
          'display_name', p.display_name,
          'display_name_bn', p.display_name_bn,
          'availability', case
            when exists (
              select 1 from public.reports r
              where r.technician_id = p.id and r.status <> 'resolved'
            ) then 'busy'
            else 'free'
          end
        )
        order by p.display_name
      ),
      '[]'::jsonb
    )
    from public.profiles p
    where p.role = 'technician' and p.factory_id = public.my_factory_id()
  );
end;
$$;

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

  -- The state row belongs to the same factory as its machine.
  insert into public.machine_states (machine_id, state, factory_id)
  select m.id, public.compute_machine_state(m.id), m.factory_id
  from public.machines m
  where m.id = p_machine_id
  on conflict (machine_id) do update
    set state = excluded.state
    where public.machine_states.state is distinct from excluded.state;
end;
$$;

create or replace function public.list_machine_states()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(
    array['worker', 'technician', 'manager', 'owner']::public.user_role[]
  );

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object('machine_id', s.machine_id, 'state', s.state)
        order by m.name
      ),
      '[]'::jsonb
    )
    from public.machine_states s
    join public.machines m on m.id = s.machine_id
    where s.factory_id = public.my_factory_id()
  );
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
    where m.retired_at is null and m.factory_id = public.my_factory_id()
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
      and m.factory_id = public.my_factory_id()
      and not exists (select 1 from public.profiles p where p.machine_id = m.id)
      and not exists (
        select 1 from public.invite_codes c
        where c.machine_id = m.id and c.used_at is null and c.expires_at > now()
      )
  );
end;
$$;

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

create or replace function public.list_expenses(status text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);

  if list_expenses.status is not null
     and list_expenses.status not in ('waiting', 'approved', 'rejected') then
    raise exception 'INVALID_INPUT';
  end if;

  return (
    select coalesce(
      jsonb_agg(public.expense_json(e) order by e.created_at desc, e.id),
      '[]'::jsonb
    )
    from public.expenses e
    where e.factory_id = public.my_factory_id()
      and (list_expenses.status is null or e.status::text = list_expenses.status)
  );
end;
$$;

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

create or replace function public.decide_expense(
  expense_id text,
  decision   text,
  reason     text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason  text;
  v_expense public.expenses;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  if decide_expense.decision is null
     or decide_expense.decision not in ('approved', 'rejected') then
    raise exception 'INVALID_INPUT';
  end if;

  -- A rejection needs a short reason. For an approval it is ignored.
  if decide_expense.decision = 'rejected' then
    v_reason := trim(coalesce(decide_expense.reason, ''));
    if length(v_reason) not between 1 and 300 then
      raise exception 'INVALID_INPUT';
    end if;
  end if;

  select * into v_expense
  from public.expenses e
  where e.id = public.try_uuid(decide_expense.expense_id)
    and e.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_expense.status <> 'waiting' then
    raise exception 'EXPENSE_ALREADY_DECIDED';
  end if;

  update public.expenses e
  set status           = decide_expense.decision::public.expense_status,
      decided_by       = (select auth.uid()),
      decided_at       = now(),
      rejection_reason = v_reason
  where e.id = v_expense.id
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;

create or replace function public.record_expense(expense_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  select * into v_expense
  from public.expenses e
  where e.id = public.try_uuid(record_expense.expense_id)
    and e.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- Blocked until approved: waiting and rejected expenses cannot be recorded.
  if v_expense.status <> 'approved' then
    raise exception 'EXPENSE_NOT_APPROVED';
  end if;

  if v_expense.recorded_at is not null then
    raise exception 'EXPENSE_ALREADY_RECORDED';
  end if;

  update public.expenses e
  set recorded_by = (select auth.uid()),
      recorded_at = now()
  where e.id = v_expense.id
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;

create or replace function public.get_expense_limit()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['owner']::public.user_role[]);

  -- With no row yet, both answers are JSON null.
  return jsonb_build_object(
    'amount',     (select s.limit_amount from public.expense_settings s
                   where s.factory_id = public.my_factory_id()),
    'updated_at', (select s.updated_at from public.expense_settings s
                   where s.factory_id = public.my_factory_id())
  );
end;
$$;

create or replace function public.set_expense_limit(amount numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.expense_settings;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  if not public.is_money(set_expense_limit.amount) then
    raise exception 'INVALID_INPUT';
  end if;

  insert into public.expense_settings (factory_id, limit_amount, updated_at)
  values (public.my_factory_id(), set_expense_limit.amount, now())
  on conflict (factory_id) do update
    set limit_amount = excluded.limit_amount,
        updated_at   = excluded.updated_at
  returning * into v_row;

  return jsonb_build_object('amount', v_row.limit_amount, 'updated_at', v_row.updated_at);
end;
$$;

create or replace function public.list_part_types()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['technician', 'manager', 'owner']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(public.part_type_json(pt) order by pt.name),
      '[]'::jsonb
    )
    from public.part_types pt
    where pt.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.set_part_limit(part_type_id text, amount numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_part public.part_types;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  if not public.is_money(set_part_limit.amount) then
    raise exception 'INVALID_INPUT';
  end if;
  if public.try_uuid(set_part_limit.part_type_id) is null then
    raise exception 'INVALID_INPUT';
  end if;

  select * into v_part
  from public.part_types pt
  where pt.id = public.try_uuid(set_part_limit.part_type_id)
    and pt.factory_id = public.my_factory_id();
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  insert into public.part_limits (part_type_id, amount, set_by)
  values (v_part.id, set_part_limit.amount, (select auth.uid()));

  return public.part_type_json(v_part);
end;
$$;

create or replace function public.get_part_limit_history(part_type_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_part_id uuid;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  v_part_id := public.try_uuid(get_part_limit_history.part_type_id);
  if v_part_id is null
     or not exists (select 1 from public.part_types pt where pt.id = v_part_id and pt.factory_id = public.my_factory_id()) then
    raise exception 'NOT_FOUND';
  end if;

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'amount', l.amount,
          'set_at', l.set_at,
          'set_by', public.person_json(l.set_by)
        )
        order by l.change_no desc
      ),
      '[]'::jsonb
    )
    from public.part_limits l
    where l.part_type_id = v_part_id
  );
end;
$$;

create or replace function public.submit_expense(
  report_id    text,
  part_type_id text,
  amount       numeric,
  reason       text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me      uuid;
  v_report  public.reports;
  v_part    public.part_types;
  v_reason  text;
  v_limit   numeric(12, 2);
  v_details jsonb;
  v_expense public.expenses;
begin
  perform public.require_role(array['technician']::public.user_role[]);
  v_me := (select auth.uid());

  -- The job: it exists, it is mine, I accepted it, and I started it.
  select * into v_report
  from public.reports r
  where r.id = public.try_uuid(submit_expense.report_id)
    and r.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_report.technician_id is distinct from v_me then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_report.accepted_at is null then
    raise exception 'JOB_NOT_ACCEPTED';
  end if;
  if v_report.status = 'waiting' then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;

  -- The part: it must be a real part type.
  if public.try_uuid(submit_expense.part_type_id) is null then
    raise exception 'INVALID_INPUT';
  end if;
  select * into v_part
  from public.part_types pt
  where pt.id = public.try_uuid(submit_expense.part_type_id)
    and pt.factory_id = public.my_factory_id();
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- The amount and the reason.
  if not public.is_money(submit_expense.amount) or submit_expense.amount = 0 then
    raise exception 'INVALID_INPUT';
  end if;
  v_reason := trim(coalesce(submit_expense.reason, ''));
  if length(v_reason) not between 1 and 500 then
    raise exception 'INVALID_INPUT';
  end if;

  -- The job details, copied from the database now (the app cannot change them).
  v_details := jsonb_build_object(
    'machine', (
      select jsonb_build_object(
        'id', m.id, 'name', m.name, 'name_bn', m.name_bn,
        'code', m.code, 'seat', m.seat, 'floor', m.floor
      )
      from public.machines m
      where m.id = v_report.machine_id
    ),
    'problem', v_report.description,
    'reported_by', public.person_json(v_report.reported_by),
    'reported_at', v_report.created_at,
    'accepted_at', v_report.accepted_at,
    'job_status', v_report.status,
    'finished_at', case when v_report.status = 'resolved' then v_report.updated_at end
  );

  -- The limit of THIS part. At or under it: approved. Over it, or no limit: waits.
  v_limit := public.current_part_limit(v_part.id);

  insert into public.expenses (
    report_id, technician_id, part_type_id, amount, reason, status,
    limit_at_submit, job_details
  )
  values (
    v_report.id, v_me, v_part.id, submit_expense.amount, v_reason,
    case
      when v_limit is not null and submit_expense.amount <= v_limit
        then 'approved'::public.expense_status
      else 'waiting'::public.expense_status
    end,
    v_limit, v_details
  )
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;

create or replace function public.floor_json(p_floor public.factory_floors)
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
      where m.factory_id = p_floor.factory_id
        and m.floor = p_floor.number and m.retired_at is null
    )
  );
$$;

create or replace function public.list_floors()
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
    where f.retired_at is null and f.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.list_removed_floors()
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
    where f.retired_at is not null and f.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.rename_floor(floor_number integer, name text default null)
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
    and f.factory_id = public.my_factory_id()
  returning * into v_floor;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.floor_json(v_floor);
end;
$$;

create or replace function public.remove_floor(floor_number integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.factory_floors f
  where f.number = remove_floor.floor_number and f.retired_at is null
    and f.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if exists (select 1 from public.machines m where m.floor = remove_floor.floor_number and m.factory_id = public.my_factory_id()) then
    raise exception 'FLOOR_NOT_EMPTY';
  end if;

  update public.factory_floors f set retired_at = now()
  where f.number = remove_floor.floor_number and f.factory_id = public.my_factory_id();
  return jsonb_build_object('number', remove_floor.floor_number);
end;
$$;

create or replace function public.restore_floor(floor_number integer)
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
    and f.factory_id = public.my_factory_id()
  returning * into v_floor;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.floor_json(v_floor);
end;
$$;

create or replace function public.delete_floor(floor_number integer)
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
  where f.number = delete_floor.floor_number and f.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_floor.retired_at is null then
    raise exception 'NOT_REMOVED';
  end if;

  if exists (
    select 1 from public.machines m
    where m.factory_id = public.my_factory_id()
      and (m.floor = v_floor.number or m.retired_floor = v_floor.number)
  ) then
    raise exception 'FLOOR_NOT_EMPTY';
  end if;

  delete from public.factory_floors f
  where f.number = v_floor.number and f.factory_id = public.my_factory_id();
  return jsonb_build_object('number', v_floor.number);
end;
$$;

create or replace function public.list_machine_types()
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
    where t.retired_at is null and t.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.list_removed_machine_types()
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
    where t.retired_at is not null and t.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.rename_machine_type(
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
      and t.factory_id = public.my_factory_id()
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

create or replace function public.remove_machine_type(machine_type_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := public.try_uuid(remove_machine_type.machine_type_id);
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.machine_types t where t.id = v_id and t.retired_at is null
    and t.factory_id = public.my_factory_id() for update;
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

create or replace function public.restore_machine_type(machine_type_id text)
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
    and t.factory_id = public.my_factory_id()
  returning * into v_type;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.machine_type_json(v_type);
end;
$$;

create or replace function public.delete_machine_type(machine_type_id text)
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
    and t.factory_id = public.my_factory_id()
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

create or replace function public.list_factory_machines()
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
    where m.retired_at is null and m.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.list_removed_machines()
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
    where m.retired_at is not null and m.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.save_machine(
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
  perform 1 from public.machine_types t where t.id = v_type and t.retired_at is null
    and t.factory_id = public.my_factory_id() for share;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  perform 1 from public.factory_floors f where f.number = p_floor and f.retired_at is null
    and f.factory_id = public.my_factory_id() for share;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- Names and codes are unique, also against retired machines (capitals do not count).
  if exists (
    select 1 from public.machines m
    where m.id is distinct from p_id
      and m.factory_id = public.my_factory_id()
      and (lower(m.name) = lower(v_name) or m.code = v_code)
  ) then
    raise exception 'NAME_TAKEN';
  end if;
  if v_seat is not null and exists (
    select 1 from public.machines m
    where m.id is distinct from p_id and m.floor = p_floor and m.seat = v_seat
      and m.factory_id = public.my_factory_id()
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

create or replace function public.update_machine(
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

  perform 1 from public.machines m where m.id = v_id and m.retired_at is null
    and m.factory_id = public.my_factory_id() for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return public.save_machine(
    v_id, update_machine.name, update_machine.machine_type_id, update_machine.floor_number,
    update_machine.code, update_machine.seat, update_machine.name_bn
  );
end;
$$;

create or replace function public.remove_machine(machine_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := public.try_uuid(remove_machine.machine_id);
begin
  perform public.require_role(array['manager']::public.user_role[]);

  perform 1 from public.machines m where m.id = v_id and m.retired_at is null
    and m.factory_id = public.my_factory_id() for update;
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

create or replace function public.restore_machine(machine_id text)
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
    and m.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  update public.factory_floors f set retired_at = null
  where f.number = v_machine.retired_floor and f.retired_at is not null
    and f.factory_id = v_machine.factory_id;
  update public.machine_types t set retired_at = null
  where t.id = v_machine.type_id and t.retired_at is not null;

  v_seat := v_machine.retired_seat;
  if exists (
    select 1 from public.machines m
    where m.factory_id = v_machine.factory_id
      and m.floor = v_machine.retired_floor and m.seat = v_seat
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

create or replace function public.delete_machine(machine_id text)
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
    and m.factory_id = public.my_factory_id()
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

create or replace function public.list_workers()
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
    where p.role = 'worker' and p.factory_id = public.my_factory_id()
  );
end;
$$;

create or replace function public.set_worker_machine(worker_id text, machine_id text default null)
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

  perform 1 from public.profiles p where p.id = v_worker_id and p.role = 'worker'
    and p.factory_id = public.my_factory_id() for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if set_worker_machine.machine_id is not null then
    perform 1 from public.machines m
    where m.id = v_machine_id and m.retired_at is null
      and m.factory_id = public.my_factory_id()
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
      select jsonb_build_object('id', f.id, 'name', f.name)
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

  -- Way 2: a good invite code. Anything else is refused.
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
-- 9. Write it in the notebook of run files
-- -----------------------------------------------------------------------------
insert into public.applied_migrations (name, note) values
  ('20261211100000_factories.sql', 'this file')
on conflict (name) do nothing;

commit;
