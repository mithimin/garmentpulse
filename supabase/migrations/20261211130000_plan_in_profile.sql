-- =============================================================================
-- 20261211130000_plan_in_profile.sql
--
-- What this is for (task GP-64): a person's profile now says which plan their
-- factory is on ("free" or "paid"), so the website can show it. Only
-- get_my_profile() changes, and only inside its "factory" part. No data changes.
--
-- It needs 20261211120000_new_factory_signup.sql, which added the plan.
-- Nothing here lets anyone CHANGE a plan: that comes with paying.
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

insert into public.applied_migrations (name, note) values
  ('20261211130000_plan_in_profile.sql', 'this file')
on conflict (name) do nothing;

commit;
