-- =============================================================================
-- 20261212110000_apply_layout.sql
--
-- What this is for (task GP-86, the first step of the AI layout agent, PRD FR-08):
-- ONE database function, apply_layout(layout), that saves a whole factory layout
-- in one go: floors, machine types and machines with their seats and codes.
--
-- Why one function: the AI will only PROPOSE a layout (a later task). A person
-- looks at it, and only then does it get saved. Saving 60 machines one by one
-- from the website could stop half way. This function is ALL OR NOTHING: if any
-- single thing is wrong, nothing at all is saved.
--
-- It does not invent new rules. Every machine goes through save_machine(), the
-- same function the "Add machine" button uses, so names, codes and seats stay
-- unique and every factory only touches its own data.
--
-- The shape of the layout (docs/api-contract.md section 4.12):
--   { "floors":        [ { "number": 1, "name": "Sewing floor" } ],
--     "machine_types": [ { "name": "Sewing", "name_bn": "সেলাই" } ],
--     "machines":      [ { "name": "Sewing machine 01", "name_bn": null,
--                          "type": "Sewing", "floor": 1, "code": "SM-01", "seat": "A1" } ] }
--
-- Rules:
--   * only a manager may call it (NOT_ALLOWED otherwise);
--   * at most 99 floors, 40 machine types and 500 machines in one layout, and
--     something to save (INVALID_INPUT);
--   * a floor or type that is already SHOWN in this factory is reused; a floor
--     or type that was removed keeps its number or name taken (NAME_TAKEN);
--   * the same floor number or type name twice in one layout is INVALID_INPUT;
--   * a machine names its type by NAME (capitals do not count) and its floor by
--     number; one that is not in the layout and not shown in the factory is
--     NOT_FOUND;
--   * machine name, code and seat clashes give NAME_TAKEN and SEAT_TAKEN.
--
-- It needs 20261211100000_factories.sql (save_machine, my_factory_id).
-- No data is changed by this file.
-- =============================================================================

begin;

create or replace function public.apply_layout(layout jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_floors        jsonb;
  v_types         jsonb;
  v_machines      jsonb;
  e               jsonb;
  v_number        integer;
  v_name          text;
  v_name_bn       text;
  v_type_name     text;
  v_floor_number  integer;
  v_type_id       uuid;
  v_floor_ids     integer[] := '{}';
  v_type_names    text[] := '{}';
  v_floors_added  integer := 0;
  v_types_added   integer := 0;
  v_added         integer := 0;
  v_retired       timestamptz;
  v_seen          boolean;
begin
  perform public.require_role(array['manager']::public.user_role[]);

  -- 1. The shape: an object with three lists, not too long, something to save.
  if layout is null or jsonb_typeof(layout) <> 'object' then
    raise exception 'INVALID_INPUT';
  end if;
  v_floors   := layout -> 'floors';
  v_types    := layout -> 'machine_types';
  v_machines := layout -> 'machines';
  if jsonb_typeof(v_floors) is distinct from 'array'
     or jsonb_typeof(v_types) is distinct from 'array'
     or jsonb_typeof(v_machines) is distinct from 'array'
     or jsonb_array_length(v_floors) > 99
     or jsonb_array_length(v_types) > 40
     or jsonb_array_length(v_machines) > 500
     or jsonb_array_length(v_floors) + jsonb_array_length(v_types) + jsonb_array_length(v_machines) = 0 then
    raise exception 'INVALID_INPUT';
  end if;

  -- 2. Floors. A shown floor is reused, a new number is added.
  for e in select value from jsonb_array_elements(v_floors) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'number') is distinct from 'number'
       or (e ? 'name' and jsonb_typeof(e -> 'name') not in ('string', 'null')) then
      raise exception 'INVALID_INPUT';
    end if;
    begin
      v_number := (e ->> 'number')::integer;
    exception when others then
      raise exception 'INVALID_INPUT';
    end;
    v_name := nullif(btrim(coalesce(e ->> 'name', '')), '');
    if v_number not between 1 and 99 or length(v_name) > 40 or v_number = any (v_floor_ids) then
      raise exception 'INVALID_INPUT';
    end if;
    v_floor_ids := v_floor_ids || v_number;

    select f.retired_at, true into v_retired, v_seen
    from public.factory_floors f
    where f.number = v_number and f.factory_id = public.my_factory_id();
    if found then
      if v_retired is not null then
        raise exception 'NAME_TAKEN';  -- a removed floor keeps its number
      end if;
    else
      insert into public.factory_floors (number, name) values (v_number, v_name);
      v_floors_added := v_floors_added + 1;
    end if;
  end loop;

  -- 3. Machine types. A shown type (capitals do not count) is reused.
  for e in select value from jsonb_array_elements(v_types) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'name') is distinct from 'string'
       or (e ? 'name_bn' and jsonb_typeof(e -> 'name_bn') not in ('string', 'null')) then
      raise exception 'INVALID_INPUT';
    end if;
    v_name    := btrim(e ->> 'name');
    v_name_bn := nullif(btrim(coalesce(e ->> 'name_bn', '')), '');
    if length(v_name) not between 1 and 40 or length(v_name_bn) > 40
       or lower(v_name) = any (v_type_names) then
      raise exception 'INVALID_INPUT';
    end if;
    v_type_names := v_type_names || lower(v_name);

    select t.retired_at, true into v_retired, v_seen
    from public.machine_types t
    where lower(btrim(t.name)) = lower(v_name) and t.factory_id = public.my_factory_id();
    if found then
      if v_retired is not null then
        raise exception 'NAME_TAKEN';  -- a removed type keeps its name
      end if;
    else
      insert into public.machine_types (name, name_bn) values (v_name, v_name_bn);
      v_types_added := v_types_added + 1;
    end if;
  end loop;

  -- 4. Machines, one by one, through the same function as "Add machine".
  for e in select value from jsonb_array_elements(v_machines) loop
    if jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e -> 'name') is distinct from 'string'
       or jsonb_typeof(e -> 'type') is distinct from 'string'
       or jsonb_typeof(e -> 'floor') is distinct from 'number'
       or (e ? 'name_bn' and jsonb_typeof(e -> 'name_bn') not in ('string', 'null'))
       or (e ? 'code' and jsonb_typeof(e -> 'code') not in ('string', 'null'))
       or (e ? 'seat' and jsonb_typeof(e -> 'seat') not in ('string', 'null')) then
      raise exception 'INVALID_INPUT';
    end if;
    begin
      v_floor_number := (e ->> 'floor')::integer;
    exception when others then
      raise exception 'INVALID_INPUT';
    end;
    v_type_name := btrim(e ->> 'type');

    select t.id into v_type_id
    from public.machine_types t
    where lower(btrim(t.name)) = lower(v_type_name)
      and t.retired_at is null and t.factory_id = public.my_factory_id();
    if v_type_id is null then
      raise exception 'NOT_FOUND';
    end if;

    perform public.save_machine(
      null, e ->> 'name', v_type_id::text, v_floor_number,
      e ->> 'code', e ->> 'seat', e ->> 'name_bn'
    );
    v_added := v_added + 1;
  end loop;

  return jsonb_build_object(
    'floors_added', v_floors_added,
    'machine_types_added', v_types_added,
    'machines_added', v_added
  );
end;
$$;

-- Logged-in people only (the role is checked inside), like the other layout functions.
revoke all on function public.apply_layout(jsonb) from public, anon;
grant execute on function public.apply_layout(jsonb) to authenticated;

insert into public.applied_migrations (name, note) values
  ('20261212110000_apply_layout.sql', 'this file')
on conflict (name) do nothing;

commit;
