-- =============================================================================
-- 20261214130000_ban_keeps_limits.sql
--
-- What this is for (task GP-90): the ban file (20261214100000) rewrote
-- get_my_profile() from an older copy, so the free plan's numbers
-- (factory.limits, task GP-65) went missing from the profile. This puts them
-- back and keeps the ban check. Nothing else changes.
--
-- Never edit an old migration. Add a NEW file for every change.
-- =============================================================================

begin;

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
  ('20261214130000_ban_keeps_limits.sql', 'this file')
on conflict (name) do nothing;

commit;
