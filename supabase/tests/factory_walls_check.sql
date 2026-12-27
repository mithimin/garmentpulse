-- =============================================================================
-- Factory walls check (task GP-70): one factory can never see or touch another
-- =============================================================================
-- What this file does, in plain words:
--   It builds TWO pretend factories, each with an owner, a manager, a worker, a
--   technician, floors, machines, reports, a repair cost and invite codes. Then
--   the people of factory B try everything against factory A:
--     * every list: no id, code or name of A may ever appear, and B's lists do
--       not change at all when A is filled with data,
--     * every function that takes an id: A's ids get exactly the same answer
--       as ids that do not exist,
--     * every table by hand: no row of A can be read, changed, added or removed,
--     * a visitor who is not logged in gets nothing at all.
--   Then B uses the same floor numbers and seats as A, which must work, and at
--   the end all of A's rows are compared with a copy taken before.
--
--   It also fails by itself when someone adds a NEW function or table and does
--   not cover it here, so the walls cannot quietly get a hole later.
--
--   api_rules_check.sql tests the product rules. This file only tests the walls,
--   and it does not need the seed: it makes its own people.
--
-- HOW TO RUN
--   Supabase dashboard > SQL Editor > New query. Paste this whole file. Run.
--
-- HOW TO READ THE RESULT
--   Like the rules check, it ENDS WITH AN "ERROR" ON PURPOSE, which undoes
--   everything it made. The error message is the report.
-- =============================================================================

-- Runs one statement as one person, and gives back the answer or the error.
-- (It lives in pg_temp, a scratch space that disappears with the connection.)
create or replace function pg_temp.walls_try(
  p_person uuid, p_role text, p_sql text, out result jsonb, out err text
)
language plpgsql
as $fn$
begin
  begin
    perform set_config(
      'request.jwt.claims',
      case when p_person is null then jsonb_build_object('role', p_role)::text
           else jsonb_build_object('sub', p_person, 'role', p_role)::text end,
      true);
    execute format('set local role %I', p_role);
    execute p_sql into result;
  exception when others then
    err := sqlerrm;
    result := null;
  end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$fn$;

-- Puts the remembered values into a statement: $A_REPORT, $B_TECH and so on.
create or replace function pg_temp.walls_fill(p_sql text, p_vars jsonb)
returns text
language plpgsql
as $fn$
declare
  k text;
begin
  for k in select x from jsonb_object_keys(p_vars) x order by length(x) desc loop
    p_sql := replace(p_sql, '$' || k, p_vars ->> k);
  end loop;
  return p_sql;
end;
$fn$;

do $walls$
declare
  v_a        uuid := gen_random_uuid();
  v_b        uuid := gen_random_uuid();
  v_vars     jsonb := '{}';
  v_n        int := 0;
  v_failed   int := 0;
  v_lines    text := '';
  v_side     text;
  v_mark     text;
  v_factory  uuid;
  v_role     text;
  v_id       uuid;
  v_secrets  text[];
  v_before   jsonb;
  v_after    jsonb;
  v_tables   text[];
  v_table    text;
  v_covered  text[] := '{}';
  v_call     text;
  v_leaks    text;
  v_seen     boolean;
  v_alone    jsonb := '{}';
  v_ghost    jsonb;
  v_expected text;
  r          record;
  s          text;
  step       record;

  c_roles constant text[] := array['owner', 'manager', 'worker', 'technician'];

  -- The setup, run once for each factory: who asks, what they run, and the name
  -- under which the new id (or code) is remembered. "#" becomes A or B, and
  -- "@" becomes the factory's own marker word.
  c_setup constant jsonb := $json$[
    ["manager", "add_floor(1, '@ floor')"],
    ["manager", "add_machine_type('Shared type name')", "#_TYPE"],
    ["manager", "add_machine_type('@ gone type')", "#_GONETYPE"],
    ["manager", "remove_machine_type('$#_GONETYPE')"],
    ["manager", "add_machine('@ machine', '$#_TYPE', 1, 'W-1', 'A1')", "#_MACHINE"],
    ["manager", "add_machine('@ free machine', '$#_TYPE', 1)", "#_FREE"],
    ["manager", "add_machine('@ code machine', '$#_TYPE', 1)", "#_HELD"],
    ["manager", "add_machine('@ gone machine', '$#_TYPE', 1)", "#_GONE"],
    ["manager", "remove_machine('$#_GONE')"],
    ["manager", "set_worker_machine('$#_WORKER', '$#_MACHINE')"],
    ["manager", "create_invite_code('technician')", "#_TECHCODE"],
    ["manager", "create_invite_code('worker', '$#_HELD')", "#_WORKCODE"],
    ["owner", "create_invite_code('manager')", "#_MGRCODE"],
    ["owner", "add_part_type('@ part')", "#_PART"],
    ["owner", "set_part_limit('$#_PART', 10)"],
    ["owner", "set_expense_limit(50)"],
    ["worker", "create_report('$#_MACHINE', '@ first report')", "#_REPORT"],
    ["manager", "assign_technician('$#_REPORT', '$#_TECHNICIAN')"],
    ["technician", "accept_job('$#_REPORT')"],
    ["technician", "update_job_status('$#_REPORT', 'in_progress')"],
    ["technician", "submit_expense('$#_REPORT', '$#_PART', 500, '@ cost')", "#_EXPENSE"],
    ["technician", "use_assistant_quota()"],
    ["owner", "start_plan_payment()", "#_PAY"],
    ["worker", "create_report('$#_MACHINE', '@ queued report')", "#_QUEUED"]
  ]$json$;

  -- Every function that only READS. The people of B may get their own things or
  -- NOT_ALLOWED, never anything of A.
  c_reads constant text[] := array[
    'get_my_profile()', 'get_my_role()', 'get_owner_summary()', 'get_expense_limit()',
    'list_expenses()', 'list_plan_payments()', 'list_factory_machines()', 'list_floors()', 'list_free_machines()',
    'list_invite_codes()', 'list_people()', 'list_machine_states()', 'list_machine_types()', 'list_machines()',
    'list_my_expenses()', 'list_my_jobs(true)', 'list_my_report_history()', 'list_my_reports()',
    'list_my_factories()', 'list_factory_owners()', 'list_floor_seats(1)', 'list_floor_seats(71)',
    'list_part_types()', 'list_removed_floors()', 'list_removed_machine_types()',
    'list_removed_machines()', 'list_reports()', 'list_technicians()', 'list_workers()'
  ];

  -- Every way to point at something of A. Each must say NOT_FOUND or NOT_ALLOWED
  -- to every person of B. Any other answer means the function reached A's row.
  -- (Floor 71 and the removed floor 72 exist only in A.)
  c_attacks constant text[] := array[
    $q$get_report('$A_REPORT')$q$,
    $q$ban_person('$A_WORKER')$q$,
    $q$ban_person('$A_MANAGER')$q$,
    $q$switch_factory('$A_FACTORY')$q$,
    $q$remove_factory_owner('$A_MANAGER')$q$,
    $q$apply_layout('{"floors":[],"machine_types":[],"machines":[{"name":"Walls thief","type":"SECRET-A gone type","floor":71}]}'::jsonb)$q$,
    $q$get_expense('$A_EXPENSE')$q$,
    $q$accept_job('$A_REPORT')$q$,
    $q$update_job_status('$A_REPORT', 'resolved')$q$,
    $q$assign_technician('$A_QUEUED', '$B_TECHNICIAN')$q$,
    $q$assign_technician('$B_QUEUED', '$A_TECHNICIAN')$q$,
    $q$submit_expense('$A_REPORT', '$B_PART', 1, 'x')$q$,
    $q$submit_expense('$B_REPORT', '$A_PART', 1, 'x')$q$,
    $q$decide_expense('$A_EXPENSE', 'approved')$q$,
    $q$record_expense('$A_EXPENSE')$q$,
    $q$list_expense_messages('$A_EXPENSE')$q$,
    $q$send_expense_message('$A_EXPENSE', 'x')$q$,
    $q$create_report('$A_MACHINE', 'x')$q$,
    $q$create_invite_code('worker', '$A_FREE')$q$,
    $q$set_part_limit('$A_PART', 1)$q$,
    $q$get_part_limit_history('$A_PART')$q$,
    $q$rename_floor(71, 'x')$q$,
    $q$remove_floor(71)$q$,
    $q$restore_floor(72)$q$,
    $q$delete_floor(72)$q$,
    $q$rename_machine_type('$A_TYPE', 'x')$q$,
    $q$remove_machine_type('$A_TYPE')$q$,
    $q$restore_machine_type('$A_GONETYPE')$q$,
    $q$delete_machine_type('$A_GONETYPE')$q$,
    $q$add_machine('x1', '$A_TYPE', 1)$q$,
    $q$add_machine('x2', '$B_TYPE', 71)$q$,
    $q$update_machine('$A_MACHINE', 'x3', '$B_TYPE', 1)$q$,
    $q$update_machine('$B_MACHINE', 'x4', '$A_TYPE', 1)$q$,
    $q$update_machine('$B_MACHINE', 'x5', '$B_TYPE', 71)$q$,
    $q$remove_machine('$A_FREE')$q$,
    $q$restore_machine('$A_GONE')$q$,
    $q$delete_machine('$A_GONE')$q$,
    $q$set_worker_machine('$A_WORKER', null)$q$,
    $q$set_worker_machine('$B_WORKER', '$A_FREE')$q$,
    $q$apply_worker_assignments('[{"worker_id":"$A_WORKER","machine_id":"$A_FREE"}]'::jsonb)$q$,
    $q$apply_worker_assignments('[{"worker_id":"$B_WORKER","machine_id":"$A_FREE"}]'::jsonb)$q$
  ];

  -- Functions with no id to aim at. B may use them on its OWN factory; A's rows
  -- must stay as they were.
  c_own constant text[] := array[
    $q$add_floor(5)$q$,
    $q$apply_layout('{"floors":[{"number":5}],"machine_types":[{"name":"B layout type"}],"machines":[{"name":"B layout machine","type":"B layout type","floor":5,"code":"BL-1","seat":"A1"}]}'::jsonb)$q$,
    $q$add_machine_type('B extra type')$q$,
    $q$add_part_type('B extra part')$q$,
    $q$set_expense_limit(60)$q$,
    $q$start_plan_payment()$q$,
    $q$use_assistant_quota()$q$,
    $q$my_factory_id()$q$
  ];
begin
  -- ---- 1. Two factories and their people ----------------------------------
  foreach v_side in array array['A', 'B'] loop
    v_factory := case v_side when 'A' then v_a else v_b end;
    v_mark := case v_side when 'A' then 'SECRET-A' else 'PLAIN-B' end;
    insert into public.factories (id, name) values (v_factory, v_mark || ' factory');
    foreach v_role in array c_roles loop
      v_id := gen_random_uuid();
      insert into public.approved_accounts (factory_id, email, role, display_name)
      values (v_factory, lower('walls-' || v_side || '-' || v_role || '@example.com'),
              v_role::public.user_role, v_mark || ' ' || v_role);
      insert into auth.users (id, email, raw_user_meta_data)
      values (v_id, lower('walls-' || v_side || '-' || v_role || '@example.com'), '{}'::jsonb);
      v_vars := v_vars || jsonb_build_object(v_side || '_' || upper(v_role), v_id);
    end loop;
  end loop;

  -- B is filled first. Its lists are written down, then A is filled.
  foreach v_side in array array['B', 'A'] loop
    v_mark := case v_side when 'A' then 'SECRET-A' else 'PLAIN-B' end;
    if v_side = 'A' then
      foreach v_call in array c_reads loop
        foreach v_role in array c_roles loop
          select * into r from pg_temp.walls_try(
            (v_vars ->> ('B_' || upper(v_role)))::uuid, 'authenticated',
            'select to_jsonb(public.' || v_call || ')');
          v_alone := v_alone || jsonb_build_object(
            v_role || ' ' || v_call, coalesce(r.result, to_jsonb(r.err)));
        end loop;
      end loop;
    end if;
    for step in select value as j from jsonb_array_elements(c_setup) loop
      v_call := replace(replace(step.j ->> 1, '#', v_side), '@', v_mark);
      v_call := pg_temp.walls_fill(v_call, v_vars);
      select * into r from pg_temp.walls_try(
        (v_vars ->> (v_side || '_' || upper(step.j ->> 0)))::uuid,
        'authenticated', 'select to_jsonb(public.' || v_call || ')');
      v_n := v_n + 1;
      if r.err is not null then
        v_failed := v_failed + 1;
        v_lines := v_lines || E'\nFAIL setup ' || v_side || ': ' || v_call || '   <-- ' || r.err;
      elsif (step.j ->> 2) is not null then
        v_vars := v_vars || jsonb_build_object(
          replace(step.j ->> 2, '#', v_side),
          -- An invite code is remembered by its code, everything else by its id.
          r.result ->> case when step.j ->> 2 like '%CODE' then 'code' else 'id' end);
      end if;
    end loop;
  end loop;

  -- Two floors that only A has: 71 (with machines), and 72 which is removed.
  foreach v_call in array array[
    'add_floor(71, ''SECRET-A top'')',
    'add_machine(''SECRET-A top machine'', ''$A_TYPE'', 71, null, ''B2'')',
    'add_machine(''SECRET-A top gone'', ''$A_TYPE'', 71)',
    'add_floor(72, ''SECRET-A old'')',
    'remove_floor(72)'
  ] loop
    select * into r from pg_temp.walls_try(
      (v_vars ->> 'A_MANAGER')::uuid, 'authenticated',
      'select to_jsonb(public.' || pg_temp.walls_fill(v_call, v_vars) || ')');
    if r.err is not null then
      v_failed := v_failed + 1;
      v_lines := v_lines || E'\nFAIL setup A: ' || v_call || '   <-- ' || r.err;
    elsif r.result ->> 'name' = 'SECRET-A top gone' then
      perform pg_temp.walls_try((v_vars ->> 'A_MANAGER')::uuid, 'authenticated',
        format('select to_jsonb(public.remove_machine(%L))', r.result ->> 'id'));
    end if;
  end loop;

  -- Filling A changed nothing that B can see, not even a number.
  foreach v_call in array c_reads loop
    v_leaks := null;
    foreach v_role in array c_roles loop
      select * into r from pg_temp.walls_try(
        (v_vars ->> ('B_' || upper(v_role)))::uuid, 'authenticated',
        'select to_jsonb(public.' || v_call || ')');
      if coalesce(r.result, to_jsonb(r.err)) is distinct from v_alone -> (v_role || ' ' || v_call) then
        v_leaks := 'it changed for B ' || v_role;
      end if;
    end loop;
    v_n := v_n + 1;
    if v_leaks is not null then v_failed := v_failed + 1; end if;
    v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
               || 'B''s ' || v_call || ' is the same after A is filled' || coalesce('   <-- ' || v_leaks, '');
  end loop;

  -- ---- 2. What belongs to A -------------------------------------------------
  select array_agg(c.relname::text order by c.relname) into v_tables
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  join pg_attribute a on a.attrelid = c.oid and a.attname = 'factory_id' and not a.attisdropped
  where n.nspname = 'public' and c.relkind = 'r';

  -- Secrets: A's own id, every id in its rows, its invite codes and its marker word.
  v_secrets := array[v_a::text, 'SECRET-A'];
  foreach v_table in array v_tables loop
    for s in execute format(
      'select distinct x.value from public.%I t, jsonb_each_text(to_jsonb(t)) x
       where t.factory_id = $1
         and (x.value ~ ''^[0-9a-f]{8}-[0-9a-f]{4}-'' or x.key = ''code'' and %L = ''invite_codes'')',
      v_table, v_table) using v_a
    loop
      v_secrets := v_secrets || s;
    end loop;
  end loop;

  v_before := '{}';
  foreach v_table in array v_tables loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]'')
                    from public.%I t where t.factory_id = $1', v_table) into v_after using v_a;
    v_before := v_before || jsonb_build_object(v_table, v_after);
  end loop;

  v_vars := v_vars || jsonb_build_object('A_FACTORY', v_a);

  -- ---- 3. Every read ----------------------------------------------------------
  foreach v_call in array c_reads loop
    v_covered := v_covered || split_part(v_call, '(', 1);
    v_leaks := null;
    v_seen := false;
    foreach v_role in array c_roles loop
      select * into r from pg_temp.walls_try(
        (v_vars ->> ('B_' || upper(v_role)))::uuid, 'authenticated',
        'select to_jsonb(public.' || v_call || ')');
      if r.err is not null and r.err not like 'NOT_ALLOWED%' then
        v_leaks := 'B ' || v_role || ' got ' || r.err;
      elsif exists (select 1 from unnest(v_secrets) x where position(x in r.result::text) > 0) then
        v_leaks := 'B ' || v_role || ' can see something of A';
      end if;
      -- The same call by A, to prove the search WOULD notice a leak.
      select * into r from pg_temp.walls_try(
        (v_vars ->> ('A_' || upper(v_role)))::uuid, 'authenticated',
        'select to_jsonb(public.' || v_call || ')');
      v_seen := v_seen or exists (
        select 1 from unnest(v_secrets) x where position(x in r.result::text) > 0);
    end loop;
    v_n := v_n + 1;
    -- These three answer with a word or numbers only; they are checked below.
    if v_leaks is null and not v_seen
       and v_call not in ('get_my_role()', 'get_owner_summary()', 'get_expense_limit()') then
      v_leaks := 'A sees nothing of its own either, so this test proves nothing';
    end if;
    if v_leaks is not null then v_failed := v_failed + 1; end if;
    v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
               || 'read ' || v_call || coalesce('   <-- ' || v_leaks, '');
  end loop;

  -- Numbers: B counts only its own reports and keeps its own limit.
  select * into r from pg_temp.walls_try((v_vars ->> 'B_OWNER')::uuid, 'authenticated',
    'select public.get_owner_summary()');
  v_n := v_n + 1;
  if r.result is distinct from '{"waiting": 1, "in_progress": 1, "resolved": 0}'::jsonb then
    v_failed := v_failed + 1;
    v_lines := v_lines || E'\nFAIL B''s report counts   <-- ' || coalesce(r.result::text, r.err);
  else
    v_lines := v_lines || E'\nPASS B''s report counts are its own';
  end if;
  select * into r from pg_temp.walls_try((v_vars ->> 'B_OWNER')::uuid, 'authenticated',
    'select public.get_expense_limit()');
  v_n := v_n + 1;
  if (r.result ->> 'amount')::numeric is distinct from 50 then
    v_failed := v_failed + 1;
    v_lines := v_lines || E'\nFAIL B''s expense limit   <-- ' || coalesce(r.result::text, r.err);
  else
    v_lines := v_lines || E'\nPASS B''s expense limit is its own';
  end if;

  -- The one helper that is asked about a person: A's person is not in B.
  select * into r from pg_temp.walls_try((v_vars ->> 'B_OWNER')::uuid, 'authenticated',
    pg_temp.walls_fill($q$select to_jsonb(public.is_in_my_factory('$A_OWNER'))$q$, v_vars));
  v_covered := v_covered || 'is_in_my_factory'::text;
  v_n := v_n + 1;
  if r.result is distinct from 'false'::jsonb then
    v_failed := v_failed + 1;
    v_lines := v_lines || E'\nFAIL is_in_my_factory says yes for another factory';
  else
    v_lines := v_lines || E'\nPASS is_in_my_factory says no for another factory';
  end if;

  -- ---- 4. Every attack with an id of A ---------------------------------------
  -- "Ghost" values point at nothing at all. A's real ids must get the very same
  -- answer, so nobody can even learn that something exists.
  select jsonb_object_agg(key, case when key like 'A\_%' then to_jsonb(gen_random_uuid()) else value end)
  into v_ghost from jsonb_each(v_vars);

  foreach v_call in array c_attacks loop
    v_covered := v_covered || split_part(v_call, '(', 1);
    v_leaks := null;
    foreach v_role in array c_roles loop
      select * into r from pg_temp.walls_try(
        (v_vars ->> ('B_' || upper(v_role)))::uuid, 'authenticated',
        'select to_jsonb(public.' || pg_temp.walls_fill(
          replace(replace(replace(v_call, '(71', '(90'), '(72', '(91'), ', 71)', ', 90)'),
          v_ghost) || ')');
      v_expected := r.err;
      select * into r from pg_temp.walls_try(
        (v_vars ->> ('B_' || upper(v_role)))::uuid, 'authenticated',
        'select to_jsonb(public.' || pg_temp.walls_fill(v_call, v_vars) || ')');
      if r.err is null then
        v_leaks := 'it WORKED for B ' || v_role;
      elsif r.err not like 'NOT_FOUND%' and r.err not like 'NOT_ALLOWED%' then
        v_leaks := 'B ' || v_role || ' got ' || r.err;
      elsif r.err is distinct from v_expected then
        v_leaks := 'B ' || v_role || ' got ' || r.err || ', but ' || coalesce(v_expected, 'success')
                   || ' for a made-up id';
      end if;
    end loop;
    v_n := v_n + 1;
    if v_leaks is not null then v_failed := v_failed + 1; end if;
    v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
               || 'attack ' || v_call || coalesce('   <-- ' || v_leaks, '');
  end loop;

  -- B uses the same floor numbers and seat as A. Every step must work, as if A
  -- did not exist. (A has a shown and a removed machine on floor 71, and its
  -- floor 72 is removed and must stay so.)
  v_leaks := null;
  foreach v_call in array array[
    'add_floor(71)',
    'add_machine(''PLAIN-B top'', ''$B_TYPE'', 71, null, ''B2'')',
    'remove_machine(''$B_TOP'')',
    'remove_floor(71)',
    'restore_machine(''$B_TOP'')',
    'remove_machine(''$B_TOP'')',
    'remove_floor(71)',
    'delete_machine(''$B_TOP'')',
    'delete_floor(71)',
    'add_floor(72)',
    'add_machine(''PLAIN-B old'', ''$B_TYPE'', 72)',
    'remove_machine(''$B_TOP'')',
    'remove_floor(72)',
    'restore_machine(''$B_TOP'')'
  ] loop
    select * into r from pg_temp.walls_try(
      (v_vars ->> 'B_MANAGER')::uuid, 'authenticated',
      'select to_jsonb(public.' || pg_temp.walls_fill(v_call, v_vars) || ')');
    if r.err is not null then
      v_leaks := coalesce(v_leaks, v_call || ' got ' || r.err);
    elsif v_call like 'add_machine%' then
      v_vars := v_vars || jsonb_build_object('B_TOP', r.result ->> 'id');
    elsif v_call like 'restore_machine%'
          and r.result ->> 'floor' = '71' and r.result ->> 'seat' is distinct from 'B2' then
      v_leaks := coalesce(v_leaks, 'B lost its seat because A uses the same one');
    end if;
  end loop;
  v_n := v_n + 1;
  if v_leaks is not null then v_failed := v_failed + 1; end if;
  v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
             || 'B can use the same floor numbers and seats as A' || coalesce('   <-- ' || v_leaks, '');

  foreach v_call in array c_own loop
    v_covered := v_covered || split_part(v_call, '(', 1);
    foreach v_role in array c_roles loop
      perform pg_temp.walls_try(
        (v_vars ->> ('B_' || upper(v_role)))::uuid, 'authenticated',
        'select to_jsonb(public.' || v_call || ')');
    end loop;
  end loop;

  -- ---- 5. Tables by hand, and the visitor who is not logged in ---------------
  foreach v_table in array v_tables || 'factories'::text loop
    v_leaks := null;
    foreach v_role in array c_roles || 'visitor'::text loop
      foreach v_call in array array[
        'select to_jsonb(count(*)) from public.%1$I where %2$I = %3$L',
        'with x as (update public.%1$I set %2$I = %2$I where %2$I = %3$L returning 1)
           select to_jsonb(count(*)) from x',
        'with x as (delete from public.%1$I where %2$I = %3$L returning 1)
           select to_jsonb(count(*)) from x',
        'with x as (insert into public.%1$I (%2$I) values (%3$L) returning 1)
           select to_jsonb(count(*)) from x'
      ] loop
        select * into r from pg_temp.walls_try(
          case when v_role = 'visitor' then null
               else (v_vars ->> ('B_' || upper(v_role)))::uuid end,
          case when v_role = 'visitor' then 'anon' else 'authenticated' end,
          format(v_call, v_table,
                 case when v_table = 'factories' then 'id' else 'factory_id' end, v_a));
        if r.err is null and (r.result #>> '{}')::int > 0 then
          v_leaks := v_role || ' can ' || split_part(ltrim(replace(v_call, 'with x as (', '')), ' ', 1);
        elsif r.err is not null and r.err not like '%permission denied%'
              and r.err not like '%row-level security%' then
          v_leaks := v_role || ' got past the lock: ' || r.err;
        end if;
      end loop;
    end loop;
    v_n := v_n + 1;
    if v_leaks is not null then v_failed := v_failed + 1; end if;
    v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
               || 'table ' || v_table || coalesce('   <-- ' || v_leaks, '');
  end loop;

  -- The visitor can call nothing but check_invite_code (before sign-up).
  v_leaks := null;
  foreach v_call in array c_reads || c_attacks || c_own loop
    select * into r from pg_temp.walls_try(
      null, 'anon', 'select to_jsonb(public.' || pg_temp.walls_fill(v_call, v_vars) || ')');
    if r.err is null or r.err not like 'permission denied%' then
      v_leaks := 'a visitor can run ' || v_call;
    end if;
  end loop;
  v_n := v_n + 1;
  if v_leaks is not null then v_failed := v_failed + 1; end if;
  v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
             || 'a visitor can run no function' || coalesce('   <-- ' || v_leaks, '');

  -- ---- 6. A is exactly as before ---------------------------------------------
  foreach v_table in array v_tables loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text), ''[]'')
                    from public.%I t where t.factory_id = $1', v_table) into v_after using v_a;
    v_n := v_n + 1;
    if v_after is distinct from v_before -> v_table then
      v_failed := v_failed + 1;
      v_lines := v_lines || E'\nFAIL A''s rows in ' || v_table || ' were changed';
    else
      v_lines := v_lines || E'\nPASS A''s rows in ' || v_table || ' are unchanged';
    end if;
  end loop;

  -- ---- 7. Nothing new has been left out --------------------------------------
  select string_agg(distinct p.proname, ', ') into v_leaks
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prorettype <> 'trigger'::regtype
    and (has_function_privilege('authenticated', p.oid, 'execute')
         or has_function_privilege('anon', p.oid, 'execute'))
    -- check_invite_code answers only with a role, to anyone who has the code.
    -- create_factory and join_factory would move B's owner to another factory in
    -- the middle of these checks. api_rules_check.sql tests them.
    and p.proname <> all (v_covered || array['check_invite_code', 'create_factory', 'join_factory']);
  v_n := v_n + 1;
  if v_leaks is not null then v_failed := v_failed + 1; end if;
  v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
             || 'every function is tested here' || coalesce('   <-- add: ' || v_leaks, '');

  -- Every table has the row lock on, and says which factory each row is in.
  -- (factories IS the list of factories; applied_migrations is the team's
  -- notebook of run files. Neither holds factory data.)
  select string_agg(c.relname, ', ') into v_leaks
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (
      not c.relrowsecurity
      or c.relname not in ('factories', 'applied_migrations') and not exists (
        select 1 from pg_attribute a
        where a.attrelid = c.oid and a.attname = 'factory_id' and a.attnotnull
          and not a.attisdropped)
    );
  v_n := v_n + 1;
  if v_leaks is not null then v_failed := v_failed + 1; end if;
  v_lines := v_lines || E'\n' || case when v_leaks is null then 'PASS ' else 'FAIL ' end
             || 'every table is locked and belongs to a factory' || coalesce('   <-- ' || v_leaks, '');

  raise exception E'\n=== FACTORY WALLS CHECK: % ===\n(This "error" is on purpose. It undoes everything this check made.)\n%',
    case when v_failed = 0
         then 'ALL ' || v_n || ' CHECKS PASSED'
         else v_failed || ' OF ' || v_n || ' CHECKS FAILED' end,
    v_lines;
end;
$walls$;
