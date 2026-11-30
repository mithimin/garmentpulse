-- =============================================================================
-- Migration 20261203100000: a new worker gets a machine with the invite code
-- =============================================================================
-- Asked for by Rubaiya (2026-12-03). In the factory, a worker always works at
-- one machine, and the manager gives it to a new worker. What this file does,
-- in plain words:
--   1. A WORKER invite code now carries one machine. When the manager makes a
--      worker code, they pick a machine that is free (no worker has it, and no
--      unused worker code holds it).
--   2. When that worker signs up with the code, the machine becomes their own
--      machine (profiles.machine_id). Nobody has to set it by hand in SQL.
--   3. A worker may report a problem ONLY for their own machine. The phone does
--      not choose any other machine. create_report refuses the rest.
--   4. New function list_free_machines(): the manager's list of free machines.
--   5. New error code MACHINE_TAKEN: the machine already belongs to a worker or
--      is held by another unused worker code.
--
-- Manager and owner codes do not take a machine (a machine given with them is
-- refused with INVALID_INPUT).
--
-- Contract: docs/api-contract.md sections 4.2, 4.3, 4.7 and 6 (updated in the same change).
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. The invite code can hold one machine (empty for owner, manager, technician)
-- -----------------------------------------------------------------------------
alter table public.invite_codes
  add column machine_id uuid references public.machines (id) on delete set null;

-- Two unused worker codes may not hold the same machine.
create unique index invite_codes_one_unused_machine
  on public.invite_codes (machine_id)
  where used_at is null and machine_id is not null;


-- -----------------------------------------------------------------------------
-- 2. The sign-up guard gives the worker the machine of the code
-- -----------------------------------------------------------------------------
-- Everything else is as in migration 20261020110000 (the Bangla name, the
-- pre-approved emails, the refusals).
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
    insert into public.profiles (id, display_name, display_name_bn, email, role)
    values (new.id, v_approved.display_name, v_approved.display_name_bn, v_email, v_approved.role);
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
  insert into public.profiles (id, display_name, display_name_bn, email, role, machine_id)
  values (
    new.id, v_name, v_name_bn, v_email, v_invite.role,
    case when v_invite.role = 'worker' then v_invite.machine_id end
  );

  update public.invite_codes
  set used_by = new.id, used_at = now()
  where id = v_invite.id;

  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. create_invite_code(role, machine_id): a worker code names a machine
-- -----------------------------------------------------------------------------
-- The old version had one input (role). Postgres cannot change the inputs of a
-- function in place, so it is removed first.
drop function public.create_invite_code(text);

create function public.create_invite_code(role text, machine_id text default null)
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
    -- The machine must be free: no worker has it, and no unused code holds it.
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

revoke all on function public.create_invite_code(text, text) from public, anon;
grant execute on function public.create_invite_code(text, text) to authenticated;


-- -----------------------------------------------------------------------------
-- 4. list_free_machines(): the machines a manager may give to a new worker
-- -----------------------------------------------------------------------------
create function public.list_free_machines()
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
        where c.machine_id = m.id and c.used_at is null
      )
  );
end;
$$;

revoke all on function public.list_free_machines() from public, anon;
grant execute on function public.list_free_machines() to authenticated;


-- -----------------------------------------------------------------------------
-- 5. create_report: a worker reports only for their OWN machine
-- -----------------------------------------------------------------------------
-- Same inputs and result as before. The only new rule: the machine must be the
-- worker's own machine, otherwise NOT_ALLOWED.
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
     or not exists (select 1 from public.machines m where m.id = v_machine_id) then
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
