-- =============================================================================
-- 20261212120000_apply_worker_assignments.sql
--
-- What this is for (task GP-35): ONE database function that gives machines to
-- several workers at once. The website SUGGESTS the pairs (workers who have no
-- machine, matched to free machines), the manager checks them, and then this
-- saves them all in one step. ALL OR NOTHING: if one pair is wrong, nothing is
-- saved.
--
-- Shape of the input (docs/api-contract.md section 4.14):
--   [ { "worker_id": "...", "machine_id": "..." }, ... ]
--
-- Rules:
--   * only a manager may call it;
--   * 1 to 500 pairs, each worker once and each machine once (INVALID_INPUT);
--   * it never MOVES anybody: a worker who already has a machine is refused
--     (INVALID_INPUT). Changing one worker is the job of set_worker_machine;
--   * every pair is saved by set_worker_machine(), so the same rules apply
--     (NOT_FOUND, MACHINE_TAKEN) and one factory never touches another.
--
-- It needs 20261211100000_factories.sql. No data is changed by this file.
-- =============================================================================

begin;

create or replace function public.apply_worker_assignments(assignments jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  e           jsonb;
  v_worker    uuid;
  v_machine   uuid;
  v_workers   uuid[] := '{}';
  v_machines  uuid[] := '{}';
  v_count     integer := 0;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  if assignments is null
     or jsonb_typeof(assignments) is distinct from 'array'
     or jsonb_array_length(assignments) not between 1 and 500 then
    raise exception 'INVALID_INPUT';
  end if;

  for e in select value from jsonb_array_elements(assignments) loop
    if jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e -> 'worker_id') is distinct from 'string'
       or jsonb_typeof(e -> 'machine_id') is distinct from 'string' then
      raise exception 'INVALID_INPUT';
    end if;
    v_worker  := public.try_uuid(e ->> 'worker_id');
    v_machine := public.try_uuid(e ->> 'machine_id');
    if v_worker is null or v_machine is null then
      raise exception 'NOT_FOUND';
    end if;
    if v_worker = any (v_workers) or v_machine = any (v_machines) then
      raise exception 'INVALID_INPUT';
    end if;
    v_workers  := v_workers || v_worker;
    v_machines := v_machines || v_machine;

    -- A machine of another factory is answered like one that does not exist
    -- (contract section 2.8), before anything is said about the worker.
    perform 1 from public.machines m
    where m.id = v_machine and m.factory_id = public.my_factory_id();
    if not found then
      raise exception 'NOT_FOUND';
    end if;

    -- Locked, so nobody gives this worker a machine at the same moment.
    perform 1 from public.profiles p
    where p.id = v_worker and p.factory_id = public.my_factory_id()
      and p.machine_id is not null
    for update;
    if found then
      raise exception 'INVALID_INPUT';
    end if;

    perform public.set_worker_machine(v_worker::text, v_machine::text);
    v_count := v_count + 1;
  end loop;

  return jsonb_build_object('assigned', v_count);
end;
$$;

revoke all on function public.apply_worker_assignments(jsonb) from public, anon;
grant execute on function public.apply_worker_assignments(jsonb) to authenticated;

insert into public.applied_migrations (name, note) values
  ('20261212120000_apply_worker_assignments.sql', 'this file')
on conflict (name) do nothing;

commit;
