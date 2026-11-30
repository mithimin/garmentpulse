-- =============================================================================
-- Migration 20261204100000: an expired worker code frees its machine
-- =============================================================================
-- What this file fixes, in plain words:
--   Migration 20261203100000 gives a worker code ONE machine. A machine counted
--   as taken while any UNUSED code held it, even a code older than 7 days that
--   nobody can sign up with any more. So an unused code kept its machine for ever.
--
-- The fix:
--   1. Only a code that is unused AND not expired holds a machine.
--   2. When a manager makes a new worker code for such a machine, the old expired
--      code first lets go of it (the code itself stays, still invalid).
--   3. If two managers pick the same machine at the same moment, the second one
--      now gets MACHINE_TAKEN instead of an unexplained database error.
--
-- Nothing else changes: same function names, inputs, results, permissions and
-- error codes. ("create or replace" keeps the existing permissions.)
--
-- Contract: docs/api-contract.md section 4.7.
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. create_invite_code: as in 20261203100000, with the fix
-- -----------------------------------------------------------------------------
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
  -- Only an owner or a manager may make codes at all.
  v_caller := public.require_role(array['owner', 'manager']::public.user_role[]);

  v_wanted := lower(trim(coalesce(create_invite_code.role, '')));
  if v_wanted not in ('manager', 'worker', 'technician') then
    raise exception 'INVALID_INPUT';
  end if;

  -- Which kind of code may THIS person make?
  if not (
    (v_caller = 'owner'   and v_wanted = 'manager')
    or (v_caller = 'manager' and v_wanted in ('worker', 'technician'))
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  -- The machine: required for a worker code, refused for any other code.
  if v_wanted = 'worker' then
    v_machine_id := public.try_uuid(create_invite_code.machine_id);
    if v_machine_id is null
       or not exists (select 1 from public.machines m where m.id = v_machine_id) then
      raise exception 'NOT_FOUND';
    end if;

    -- An expired, unused code lets go of this machine.
    update public.invite_codes c
    set machine_id = null
    where c.machine_id = v_machine_id
      and c.used_at is null
      and c.expires_at <= now();

    -- The machine must be free: no worker has it, and no good code holds it.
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

  -- Insert the code. In the very unlikely case that the random code already
  -- exists, try again (up to 5 times).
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
      -- Somebody else took this machine a moment ago.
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
-- 2. list_free_machines: an expired code no longer hides its machine
-- -----------------------------------------------------------------------------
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
    where not exists (select 1 from public.profiles p where p.machine_id = m.id)
      and not exists (
        select 1 from public.invite_codes c
        where c.machine_id = m.id and c.used_at is null and c.expires_at > now()
      )
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Write it in the notebook of run files (migration 20261128100000), if present
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.applied_migrations') is not null then
    insert into public.applied_migrations (name, note) values
      ('20261203100000_worker_machine_by_code.sql', 'run by hand together with 20261204100000'),
      ('20261204100000_worker_code_expiry.sql', 'this file')
    on conflict (name) do nothing;
  end if;
end;
$$;
