-- =============================================================================
-- 20261212100000_free_plan_limits.sql
--
-- What this is for (task GP-65): the FREE plan now has limits, and the database
-- enforces them. The team agreed on these numbers:
--
--   * at most 25 people in a factory (every role counts);
--   * history of 3 months: reports and repair costs that are FINISHED and older
--     than 3 months are hidden from the lists. Nothing is deleted, so a paid
--     plan shows them again. Unfinished work always shows.
--
-- The paid plan has no limit. (docs/prd.md section 6 says 12 months of history
-- for paid; nothing is hidden there, and nothing is deleted yet.)
--
-- Where it is enforced:
--   * sign-up (the guard): a code of a full factory is refused with
--     USER_LIMIT_REACHED, and check_invite_code says so BEFORE the account exists;
--   * create_invite_code: people plus unused codes may not pass the limit;
--   * the lists: list_reports, list_my_reports, list_my_report_history,
--     list_my_jobs, list_expenses, list_my_expenses, get_owner_summary;
--   * get_my_profile tells the apps the numbers (factory.limits).
--
-- Not limited: people on the hand-approved list, and people already in a full
-- factory (nobody is removed). No data is changed by this file.
--
-- It needs 20261211130000_plan_in_profile.sql.
-- =============================================================================

begin;

-- 1. The numbers, in one place. null = no limit.
create function public.plan_user_limit(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'free' then 25 end;
$$;

create function public.plan_history_months(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'free' then 3 end;
$$;

-- 2. Finished things made before this moment are hidden for the caller's
-- factory. A paid factory has no cut-off at all.
create function public.history_cutoff()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select now() - make_interval(months => public.plan_history_months(f.plan))
     from public.factories f
     where f.id = public.my_factory_id()),
    '-infinity'::timestamptz
  );
$$;

-- 3. Is a factory at its limit of people? With p_count_codes, unused codes that
-- still work count as people too (they hold a place).
create function public.factory_is_full(p_factory uuid, p_count_codes boolean default false)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (select count(*) from public.profiles p where p.factory_id = f.id)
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

-- Only other database functions use these four. Nobody calls them directly.
revoke all on function public.plan_user_limit(text) from public, anon, authenticated;
revoke all on function public.plan_history_months(text) from public, anon, authenticated;
revoke all on function public.history_cutoff() from public, anon, authenticated;
revoke all on function public.factory_is_full(uuid, boolean) from public, anon, authenticated;

-- 4. The lists hide old finished things on the free plan.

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
      and (r.status <> 'resolved' or r.created_at >= public.history_cutoff())
  );
end;
$$;

create or replace function public.list_my_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['worker']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(public.report_json(r) order by r.created_at desc),
      '[]'::jsonb
    )
    from public.reports r
    where r.reported_by = (select auth.uid())
      and (r.status <> 'resolved' or r.created_at >= public.history_cutoff())
      -- Only the reports on MY machine. No machine assigned means no reports.
      and r.machine_id = (
        select p.machine_id from public.profiles p where p.id = (select auth.uid())
      )
  );
end;
$$;

create or replace function public.list_my_report_history()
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
      and (r.status <> 'resolved' or r.created_at >= public.history_cutoff())
  );
end;
$$;

create or replace function public.list_my_jobs(include_past boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['technician']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(public.report_json(r) order by r.created_at desc),
      '[]'::jsonb
    )
    from public.reports r
    where r.technician_id = (select auth.uid())
      and (r.status <> 'resolved' or r.created_at >= public.history_cutoff())
      and (coalesce(list_my_jobs.include_past, false) or r.status <> 'resolved')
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
      and (e.status = 'waiting' or e.created_at >= public.history_cutoff())
      and (list_expenses.status is null or e.status::text = list_expenses.status)
  );
end;
$$;

create or replace function public.list_my_expenses()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['technician']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(public.expense_json(e) order by e.created_at desc, e.id),
      '[]'::jsonb
    )
    from public.expenses e
    where e.technician_id = (select auth.uid())
      and (e.status = 'waiting' or e.created_at >= public.history_cutoff())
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
      and (r.status <> 'resolved' or r.created_at >= public.history_cutoff())
  );
end;
$$;

-- 5. Sign-up: a full factory takes nobody new.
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

  -- Way 2: a NEW factory. Only when no invite code was sent at all, so a wrong
  -- code can never turn into a new factory. The person becomes the owner of the
  -- factory made here, and can never name a factory that already exists.
  -- If anything below fails, the factory is undone together with the sign-up.
  if not (v_meta ? 'invite_code') and v_meta ? 'factory_name' then
    if length(v_factory_name) not between 1 and 80
       or length(v_name) not between 1 and 80
       or (v_name_bn is not null and length(v_name_bn) > 80) then
      raise exception 'INVALID_INPUT';
    end if;

    -- A trigger gives the new factory its five part types.
    insert into public.factories (name)
    values (v_factory_name)
    returning id into v_factory;

    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (new.id, v_name, v_name_bn, v_email, 'owner', v_factory);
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

-- A visitor with a good code is told before the account is made.
create or replace function public.check_invite_code(code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code    text;
  v_role    public.user_role;
  v_factory uuid;
begin
  -- People may type small letters or spaces around the code.
  v_code := upper(trim(coalesce(check_invite_code.code, '')));

  if v_code !~ '^[A-HJ-NP-Z2-9]{10}$' then
    raise exception 'INVALID_CODE';
  end if;

  select c.role, c.factory_id into v_role, v_factory
  from public.invite_codes c
  where c.code = v_code
    and c.used_at is null
    and c.expires_at > now();

  if v_role is null then
    raise exception 'INVALID_CODE';
  end if;

  if public.factory_is_full(v_factory) then
    raise exception 'USER_LIMIT_REACHED';
  end if;

  return jsonb_build_object('role', v_role);
end;
$$;

-- 6. Making codes: the same limit.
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

-- 7. The profile tells the apps the numbers.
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

insert into public.applied_migrations (name, note) values
  ('20261212100000_free_plan_limits.sql', 'this file')
on conflict (name) do nothing;

commit;
