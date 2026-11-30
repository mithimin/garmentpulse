-- =============================================================================
-- Migration: a worker's invite code names the worker's machine
-- =============================================================================
-- Asked for by Mithi (2026-11-30). When a manager makes a WORKER invite code,
-- the manager picks one machine by its machine code (for example SM-01). When
-- the worker signs up with that code, the worker's account gets that machine
-- straight away. Nobody has to set it by hand in SQL any more.
--
-- What this does, in plain words:
--   1. Adds an optional box `machine_id` to `invite_codes` (the code's card):
--      "the machine this code is for". Only WORKER codes may have one.
--   2. Replaces create_invite_code(role) with create_invite_code(role, machine_code):
--        * a worker code needs a machine code, and that machine must exist;
--        * the machine must not belong to a worker already, and no unused,
--          unexpired worker code may already be made for it (so two people
--          can never get the same machine);
--        * manager and technician codes must not name a machine.
--   3. list_invite_codes() also sends `machine_code` (null for non-worker codes).
--   4. Changes the sign-up guard (handle_new_user): when a worker code is used,
--      the new profile gets the code's machine.
--
-- A new migration, never an edit of an old one. Safe to run once.
-- =============================================================================


-- 1. The new column, and the rule that only worker codes may name a machine.
alter table public.invite_codes
  add column machine_id uuid references public.machines (id) on delete set null;

alter table public.invite_codes
  add constraint invite_codes_machine_only_for_workers
  check (machine_id is null or role = 'worker');


-- 2. create_invite_code: the old one-input version is replaced by a version with
--    an optional machine code. Dropping first keeps only one function of this name.
drop function public.create_invite_code(text);

create function public.create_invite_code(role text, machine_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller     public.user_role;
  v_wanted     text;
  v_code_text  text := upper(trim(coalesce(create_invite_code.machine_code, '')));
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

  if v_wanted = 'worker' then
    -- A worker code must name one machine, by its machine code (such as SM-01).
    if v_code_text = '' then
      raise exception 'INVALID_INPUT';
    end if;

    select m.id into v_machine_id
    from public.machines m
    where m.code = v_code_text;

    if v_machine_id is null then
      raise exception 'NOT_FOUND';
    end if;

    -- The machine must be free: no worker has it, and no unused code is waiting for it.
    if exists (select 1 from public.profiles p where p.machine_id = v_machine_id) then
      raise exception 'MACHINE_ALREADY_ASSIGNED';
    end if;

    if exists (
      select 1 from public.invite_codes c
      where c.machine_id = v_machine_id
        and c.used_at is null
        and c.expires_at > now()
    ) then
      raise exception 'MACHINE_ALREADY_ASSIGNED';
    end if;
  elsif v_code_text <> '' then
    -- Only worker codes may name a machine.
    raise exception 'INVALID_INPUT';
  end if;

  -- Insert the code. In the very unlikely case that the random code already
  -- exists, try again (up to 5 times).
  loop
    v_try := v_try + 1;
    begin
      insert into public.invite_codes (code, role, created_by, machine_id)
      values (public.generate_invite_code(), v_wanted::public.user_role, (select auth.uid()), v_machine_id)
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
    'machine_code', (select m.code from public.machines m where m.id = v_row.machine_id),
    'created_at', v_row.created_at,
    'expires_at', v_row.expires_at
  );
end;
$$;

revoke all on function public.create_invite_code(text, text) from public, anon;
grant execute on function public.create_invite_code(text, text) to authenticated;


-- 3. list_invite_codes: the same answer as before, plus `machine_code`.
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
          'machine_code', m.code,
          'created_at', c.created_at,
          'expires_at', c.expires_at
        )
        order by c.created_at desc
      ),
      '[]'::jsonb
    )
    from public.invite_codes c
    left join public.machines m on m.id = c.machine_id
    where c.created_by = (select auth.uid())
      and c.used_at is null
      and c.expires_at > now()
  );
end;
$$;


-- 4. The sign-up guard. Same as before (the Bangla name rules are kept), plus:
--    a worker code gives the new worker the code's machine.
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
  -- The optional Bangla name: empty means "none".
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

  -- The role and the machine come from the CODE, never from the person.
  -- machine_id is empty for manager and technician codes (and the database
  -- only lets worker codes have one).
  insert into public.profiles (id, display_name, display_name_bn, email, role, machine_id)
  values (new.id, v_name, v_name_bn, v_email, v_invite.role, v_invite.machine_id);

  update public.invite_codes
  set used_by = new.id, used_at = now()
  where id = v_invite.id;

  return new;
end;
$$;


-- 5. list_free_worker_machines(): the machines a manager may pick for a WORKER code.
--    A machine is free when no worker has it AND no unused, unexpired worker code
--    is waiting for it. The same two rules create_invite_code checks. Only the
--    machine's details are sent (no names of people, no report text).
create function public.list_free_worker_machines()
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
          'id', m.id,
          'name', m.name,
          'name_bn', m.name_bn,
          'code', m.code,
          'seat', m.seat,
          'floor', m.floor
        )
        order by m.name
      ),
      '[]'::jsonb
    )
    from public.machines m
    where m.code is not null
      and not exists (select 1 from public.profiles p where p.machine_id = m.id)
      and not exists (
        select 1 from public.invite_codes c
        where c.machine_id = m.id
          and c.used_at is null
          and c.expires_at > now()
      )
  );
end;
$$;

revoke all on function public.list_free_worker_machines() from public, anon;
grant execute on function public.list_free_worker_machines() to authenticated;
