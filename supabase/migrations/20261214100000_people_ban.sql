-- =============================================================================
-- 20261214100000_people_ban.sql
--
-- What this is for: a People list and a "ban" button.
--   * The MANAGER sees every worker and technician of the factory and can ban them.
--   * The OWNER sees every manager of the factory and can ban them.
--   * A ban is FINAL: there is no unban. Nothing is deleted.
--   * A banned person cannot use the apps: get_my_profile() refuses them with
--     ACCOUNT_BANNED, and the apps sign them out at once.
--   * Nobody can ban themselves, and nobody can ban a person of another factory.
--
-- Contract: docs/api-contract.md section 4.16. Never edit an old migration.
-- Run it with the repo's scripts, not by hand in the dashboard.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. The ban mark. Empty = not banned. Set = banned at that time (never cleared).
-- -----------------------------------------------------------------------------
alter table public.profiles add column banned_at timestamptz null;


-- -----------------------------------------------------------------------------
-- 2. get_my_profile: a banned person gets ACCOUNT_BANNED, nothing else.
--    The rest of the answer is the same as before (plan_in_profile.sql).
-- -----------------------------------------------------------------------------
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
      select jsonb_build_object('id', f.id, 'name', f.name, 'plan', f.plan)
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


-- -----------------------------------------------------------------------------
-- 3. list_people(): the people this caller may manage.
--    Manager -> workers and technicians. Owner -> managers. Same factory only.
-- -----------------------------------------------------------------------------
create function public.list_people()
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

  v_role := public.get_my_role();
  if v_role not in ('manager', 'owner') then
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

revoke all on function public.list_people() from public, anon;
grant execute on function public.list_people() to authenticated;


-- -----------------------------------------------------------------------------
-- 4. ban_person(person_id): a ban is FINAL. There is no unban.
--    Nothing is deleted: the account and its history stay in the database.
-- -----------------------------------------------------------------------------
create function public.ban_person(person_id uuid)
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
  if person_id is null then
    raise exception 'INVALID_INPUT';
  end if;

  v_role := public.get_my_role();
  if v_role not in ('manager', 'owner') then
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

  return jsonb_build_object('id', person_id, 'banned', true);
end;
$$;

revoke all on function public.ban_person(uuid) from public, anon;
grant execute on function public.ban_person(uuid) to authenticated;


insert into public.applied_migrations (name, note) values
  ('20261214100000_people_ban.sql', 'this file')
on conflict (name) do nothing;

commit;
