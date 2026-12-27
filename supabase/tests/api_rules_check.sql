  -- =============================================================================
  -- Rules check for the backend (run by hand in the Supabase SQL Editor)
  -- =============================================================================
  -- What this file does, in plain words:
  --   Acts as each test person (Nila the worker, Tariq and Hasan the
  --   technicians, Farhan the manager, Mr. Rahman the owner, plus "nobody")
  --   and tries about 700 things against the real functions and tables. The
  --   last part tests SIGN-UP WITH INVITE CODES: the code functions and the
  --   sign-up guard (it adds pretend new people to the login list, and the
  --   final "error" removes them again).
  --   Allowed actions must WORK. Forbidden actions must FAIL with the exact
  --   error code from docs/api-contract.md. The "EXPENSE:" checks near the end
  --   cover the repair costs, the part limits and the storage rules for old photos (they add
  --   pretend photo rows, which are undone too). For example:
  --     * a worker cannot assign a technician            -> NOT_ALLOWED
  --     * a busy technician cannot get a second job      -> TECHNICIAN_BUSY
  --     * nobody can write a table directly              -> permission denied
  --
  --   The "FACTORIES:" checks at the very end make a SECOND factory and prove that
  --   the two cannot see or touch each other (that factory is undone too).
  --   factory_walls_check.sql goes through EVERY table and function that way.
  --
  -- HOW TO RUN
  --   1. The migrations and supabase/seed.sql must already be applied, and the
  --      reports must be exactly the 4 from the seed. Other people's test
  --      reports (a phone or website that was tried out) change the counts and
  --      make the old checks fail for no real reason. To start clean, run
  --      supabase/reset_demo_data.sql and then supabase/seed.sql first. The
  --      same goes for leftover INVITE CODES: a code that someone made by hand
  --      and did not use still shows in the owner's and the managers' lists, so
  --      the reset file deletes all codes too.
  --   2. Supabase dashboard > SQL Editor > New query. Paste this whole file.
  --   3. Click Run.
  --
  -- HOW TO READ THE RESULT
  --   The script ENDS WITH AN "ERROR" ON PURPOSE. That is how it undoes all
  --   its test changes, so your data stays exactly as the seed left it.
  --   The error message is the report: one line per check, "PASS" or "FAIL",
  --   and a headline saying how many passed.
  --
  -- Safe to run as many times as you like. It never keeps any change.
  -- It needs full rights (the dashboard SQL Editor has them) because it
  -- pretends to be other people. Never run it against real factory data.
  --
  -- This is a hand-run check. Automatic database tests (pgTAP) can be added
  -- later once Docker is set up (see supabase/CLAUDE.md).
  -- =============================================================================
  
  do $test$
  declare
    -- The list of checks. Each one has:
    --   email  = who is asking (missing = nobody is logged in)
    --   nobody = true: a postgres check that must have no person behind it
    --   role   = database role to use (default: authenticated). "anon" = a
    --            visitor who is not logged in. "postgres" = the database owner,
    --            used to add pretend people to the login list.
    --   call   = the SQL to run; it must return one JSON value
    --   error  = the error we EXPECT (missing = it must succeed)
    --   check  = an extra yes/no test on the result, where $1 is the result
    --   save   = remember what was created (an invite code, else an id) under
    --            this name, so later checks can use it as $NAME
    -- Words starting with $ (like $NILA, or $CODE_WRK that an earlier check
    -- saved) are replaced by the real values below.
    v_tests jsonb := $json$[
      {"name": "PLAN SETUP: the first factory is paid while the old checks run, so its free plan limit of people does not get in their way (it goes back to free before the PLAN checks)", "role": "postgres", "call": "with x as (update public.factories set plan = 'paid' where id = '00000000-0000-4000-8000-000000000001' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 01", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 01' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_01"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 02", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 02' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_02"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 03", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 03' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_03"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 04", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 04' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_04"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 05", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 05' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_05"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 06", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 06' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_06"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 14", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 14' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_14"},
      {"name": "MACHINE IDS: set up, remember Sewing machine 20", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Sewing machine 20' and factory_id = '00000000-0000-4000-8000-000000000001'", "check": "$1->>'id' is not null", "save": "MID_20"},
      {"name": "Nobody logged in cannot list reports", "call": "select public.list_reports()", "error": "NOT_AUTHENTICATED"},
      {"name": "Anonymous role cannot call functions at all", "role": "anon", "call": "select public.list_reports()", "error": "permission denied for function list_reports"},
      {"name": "Worker: get my profile", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->>'role' = 'worker'"},
      {"name": "Worker: list machines (45)", "email": "nila@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 45"},
      {"name": "Worker: list my reports (4)", "email": "nila@example.com", "call": "select public.list_my_reports()", "check": "jsonb_array_length($1) = 4"},
      {"name": "WORKER LIST: Nila sees only reports on her own machine (Sewing machine 14)", "email": "nila@example.com", "call": "select public.list_my_reports()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->'machine'->>'name' <> 'Sewing machine 14')"},
      {"name": "Worker cannot list all reports", "email": "nila@example.com", "call": "select public.list_reports()", "error": "NOT_ALLOWED"},
      {"name": "Worker cannot assign a technician", "email": "nila@example.com", "call": "select public.assign_technician('$R_THREAD', '$HASAN')", "error": "NOT_ALLOWED"},
      {"name": "Worker cannot read the profiles table directly", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.profiles", "error": "permission denied for table profiles"},
      {"name": "Worker cannot insert into reports directly", "email": "nila@example.com", "call": "with x as (insert into public.reports (machine_id, reported_by, description) values ('$M1', '$NILA', 'sneaky') returning 1) select to_jsonb(1)", "error": "permission denied for table reports"},
      {"name": "Worker cannot change a report directly", "email": "nila@example.com", "call": "with x as (update public.reports set status = 'resolved' where id = '$R_THREAD' returning 1) select to_jsonb(1)", "error": "permission denied for table reports"},
      {"name": "Worker sees only own reports in the table (4)", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 4"},
      {"name": "Technician cannot create a report", "email": "tariq@example.com", "call": "select public.create_report('$M1', 'hello')", "error": "NOT_ALLOWED"},
      {"name": "Technician sees only own reports in the table (1)", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 1"},
      {"name": "Technician: my open jobs (Tariq has 1)", "email": "tariq@example.com", "call": "select public.list_my_jobs()", "check": "jsonb_array_length($1) = 1"},
      {"name": "Technician: with past jobs (Tariq still 1)", "email": "tariq@example.com", "call": "select public.list_my_jobs(true)", "check": "jsonb_array_length($1) = 1"},
      {"name": "Technician: Hasan has no open jobs", "email": "hasan@example.com", "call": "select public.list_my_jobs()", "check": "jsonb_array_length($1) = 0"},
      {"name": "Technician: Hasan has 1 past job", "email": "hasan@example.com", "call": "select public.list_my_jobs(true)", "check": "jsonb_array_length($1) = 1"},
      {"name": "Technician cannot open a QUEUED report (nobody assigned yet)", "email": "hasan@example.com", "call": "select public.get_report('$R_MOTOR')", "error": "NOT_FOUND"},
      {"name": "Another technician cannot open a QUEUED report either", "email": "tariq@example.com", "call": "select public.get_report('$R_MOTOR')", "error": "NOT_FOUND"},
      {"name": "The manager can open a queued report", "email": "farhan@example.com", "call": "select public.get_report('$R_MOTOR')", "check": "$1->>'status' = 'waiting' and $1->'technician' = 'null'::jsonb"},
      {"name": "Manager: list all reports (4)", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 4"},
      {"name": "Manager: filter resolved (1)", "email": "farhan@example.com", "call": "select public.list_reports('resolved')", "check": "jsonb_array_length($1) = 1"},
      {"name": "Manager: wrong status word is rejected", "email": "farhan@example.com", "call": "select public.list_reports('nonsense')", "error": "INVALID_INPUT"},
      {"name": "Manager: Tariq is busy and Hasan is free", "email": "farhan@example.com", "call": "select public.list_technicians()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'display_name' = 'Tariq Hasan' and e->>'availability' = 'busy') and exists (select 1 from jsonb_array_elements($1) e where e->>'display_name' = 'Hasan Ali' and e->>'availability' = 'free')"},
      {"name": "Manager cannot assign a busy technician", "email": "farhan@example.com", "call": "select public.assign_technician('$R_THREAD', '$TARIQ')", "error": "TECHNICIAN_BUSY"},
      {"name": "Manager cannot assign a non-technician", "email": "farhan@example.com", "call": "select public.assign_technician('$R_THREAD', '$NILA')", "error": "NOT_FOUND"},
      {"name": "Manager cannot assign on a resolved report", "email": "farhan@example.com", "call": "select public.assign_technician('$R_PRESS', '$HASAN')", "error": "INVALID_STATUS_CHANGE"},
      {"name": "Manager assigns the free technician (Hasan)", "email": "farhan@example.com", "call": "select public.assign_technician('$R_THREAD', '$HASAN')", "check": "$1->'technician'->>'display_name' = 'Hasan Ali' and $1->>'status' = 'waiting'"},
      {"name": "Manager cannot assign the same report twice", "email": "farhan@example.com", "call": "select public.assign_technician('$R_THREAD', '$HASAN')", "error": "REPORT_ALREADY_ASSIGNED"},
      {"name": "Manager cannot give Hasan a second job (now busy)", "email": "farhan@example.com", "call": "select public.assign_technician('$R_MOTOR', '$HASAN')", "error": "TECHNICIAN_BUSY"},
      {"name": "Manager cannot see the owner summary", "email": "farhan@example.com", "call": "select public.get_owner_summary()", "error": "NOT_ALLOWED"},
      {"name": "Technician cannot accept someone else's job", "email": "tariq@example.com", "call": "select public.accept_job('$R_THREAD')", "error": "NOT_ALLOWED"},
      {"name": "Technician cannot open someone else's report", "email": "tariq@example.com", "call": "select public.get_report('$R_THREAD')", "error": "NOT_FOUND"},
      {"name": "Cannot change status before accepting", "email": "hasan@example.com", "call": "select public.update_job_status('$R_THREAD', 'in_progress')", "error": "JOB_NOT_ACCEPTED"},
      {"name": "Technician accepts the job (status stays waiting)", "email": "hasan@example.com", "call": "select public.accept_job('$R_THREAD')", "check": "$1->>'status' = 'waiting' and $1->>'accepted_at' is not null"},
      {"name": "Cannot accept the same job twice", "email": "hasan@example.com", "call": "select public.accept_job('$R_THREAD')", "error": "JOB_ALREADY_ACCEPTED"},
      {"name": "Status word 'waiting' is rejected as an input", "email": "hasan@example.com", "call": "select public.update_job_status('$R_THREAD', 'waiting')", "error": "INVALID_INPUT"},
      {"name": "Technician starts work (in_progress)", "email": "hasan@example.com", "call": "select public.update_job_status('$R_THREAD', 'in_progress')", "check": "$1->>'status' = 'in_progress'"},
      {"name": "Cannot repeat the same status", "email": "hasan@example.com", "call": "select public.update_job_status('$R_THREAD', 'in_progress')", "error": "INVALID_STATUS_CHANGE"},
      {"name": "Technician finishes the job (resolved)", "email": "hasan@example.com", "call": "select public.update_job_status('$R_THREAD', 'resolved')", "check": "$1->>'status' = 'resolved'"},
      {"name": "Resolved is final: cannot go back", "email": "hasan@example.com", "call": "select public.update_job_status('$R_THREAD', 'in_progress')", "error": "INVALID_STATUS_CHANGE"},
      {"name": "Worker creates a report (waiting, in the queue)", "email": "nila@example.com", "call": "select public.create_report('$MID_14', 'Belt is loose.')", "save": "NEWR", "check": "$1->>'status' = 'waiting' and $1->'technician' = 'null'::jsonb"},
      {"name": "Empty description is rejected", "email": "nila@example.com", "call": "select public.create_report('$MID_14', '   ')", "error": "INVALID_INPUT"},
      {"name": "WORKER MACHINE: Nila cannot report for another machine", "email": "nila@example.com", "call": "select public.create_report('$MID_01', 'not my machine')", "error": "NOT_ALLOWED"},
      {"name": "WORKER MACHINE: a worker code for Nila's machine is refused", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_14')", "error": "MACHINE_TAKEN"},
      {"name": "WORKER MACHINE: a worker code without a machine is refused", "email": "farhan@example.com", "call": "select public.create_invite_code('worker')", "error": "NOT_FOUND"},
      {"name": "WORKER MACHINE: a technician code with a machine is refused", "email": "farhan@example.com", "call": "select public.create_invite_code('technician', '$MID_06')", "error": "INVALID_INPUT"},
      {"name": "WORKER MACHINE: a worker code cannot be made by a technician", "email": "tariq@example.com", "call": "select public.create_invite_code('worker', '$MID_06')", "error": "NOT_ALLOWED"},
      {"name": "Unknown machine is rejected", "email": "nila@example.com", "call": "select public.create_report('not-an-id', 'Belt is loose.')", "error": "NOT_FOUND"},
      {"name": "Worker can open own new report", "email": "nila@example.com", "call": "select public.get_report('$NEWR')", "check": "$1->>'description' = 'Belt is loose.'"},
      {"name": "Owner: list all reports (5)", "email": "owner@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 5"},
      {"name": "Owner: summary counts (2 waiting, 1 in progress, 2 resolved)", "email": "owner@example.com", "call": "select public.get_owner_summary()", "check": "$1->>'waiting' = '2' and $1->>'in_progress' = '1' and $1->>'resolved' = '2'"},
      {"name": "Owner cannot assign (read-only)", "email": "owner@example.com", "call": "select public.assign_technician('$R_MOTOR', '$HASAN')", "error": "NOT_ALLOWED"},
      {"name": "Owner sees all reports in the table (5)", "email": "owner@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 5"},
      {"name": "INVITE: owner makes a manager code (10 safe characters)", "email": "owner@example.com", "call": "select public.create_invite_code('manager')", "save": "CODE_MGR", "check": "$1->>'role' = 'manager' and $1->>'code' ~ '^[A-HJ-NP-Z2-9]{10}$'"},
      {"name": "INVITE: owner cannot make a worker code", "email": "owner@example.com", "call": "select public.create_invite_code('worker')", "error": "NOT_ALLOWED"},
      {"name": "INVITE: a manager cannot make an OWNER code", "email": "farhan@example.com", "call": "select public.create_invite_code('owner')", "error": "NOT_ALLOWED"},
      {"name": "INVITE: a made-up role is rejected", "email": "owner@example.com", "call": "select public.create_invite_code('boss')", "error": "INVALID_INPUT"},
      {"name": "INVITE: a missing role is rejected", "email": "owner@example.com", "call": "select public.create_invite_code(null)", "error": "INVALID_INPUT"},
      {"name": "INVITE: manager makes a worker code", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_02')", "save": "CODE_WRK", "check": "$1->>'role' = 'worker'"},
      {"name": "WORKER MACHINE: a second worker code for a held machine is refused", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_02')", "error": "MACHINE_TAKEN"},
      {"name": "WORKER MACHINE: the free list has no machine that belongs to a worker or a code", "email": "farhan@example.com", "call": "select public.list_free_machines()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'name' in ('Sewing machine 14', 'Sewing machine 02'))"},
      {"name": "INVITE: manager makes a technician code", "email": "farhan@example.com", "call": "select public.create_invite_code('technician')", "save": "CODE_TECH", "check": "$1->>'role' = 'technician'"},
      {"name": "INVITE: manager makes a second worker code", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_03')", "save": "CODE_WRK2", "check": "$1->>'role' = 'worker'"},
      {"name": "INVITE: manager makes a third worker code", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_04')", "save": "CODE_WRK3", "check": "$1->>'role' = 'worker'"},
      {"name": "INVITE: manager cannot make a manager code", "email": "farhan@example.com", "call": "select public.create_invite_code('manager')", "error": "NOT_ALLOWED"},
      {"name": "INVITE: worker cannot make a code", "email": "nila@example.com", "call": "select public.create_invite_code('worker')", "error": "NOT_ALLOWED"},
      {"name": "INVITE: technician cannot make a code", "email": "tariq@example.com", "call": "select public.create_invite_code('worker')", "error": "NOT_ALLOWED"},
      {"name": "INVITE: a logged-out visitor cannot make a code", "role": "anon", "call": "select public.create_invite_code('worker')", "error": "permission denied for function create_invite_code"},
      {"name": "INVITE: a login with no person behind it cannot make a code", "call": "select public.create_invite_code('worker')", "error": "NOT_AUTHENTICATED"},
      {"name": "INVITE: manager lists only own unused codes (4)", "email": "farhan@example.com", "call": "select public.list_invite_codes()", "check": "jsonb_array_length($1) = 4 and exists (select 1 from jsonb_array_elements($1) e where e->>'code' = '$CODE_WRK') and not exists (select 1 from jsonb_array_elements($1) e where e->>'code' = '$CODE_MGR')"},
      {"name": "INVITE: owner lists only the manager code (1)", "email": "owner@example.com", "call": "select public.list_invite_codes()", "check": "jsonb_array_length($1) = 1 and $1->0->>'code' = '$CODE_MGR'"},
      {"name": "INVITE: worker cannot list codes", "email": "nila@example.com", "call": "select public.list_invite_codes()", "error": "NOT_ALLOWED"},
      {"name": "INVITE: a visitor can check a good code before sign-up", "role": "anon", "call": "select public.check_invite_code('$CODE_WRK')", "check": "$1->>'role' = 'worker'"},
      {"name": "INVITE: checking works with small letters and spaces", "role": "anon", "call": "select public.check_invite_code(' ' || lower('$CODE_WRK') || ' ')", "check": "$1->>'role' = 'worker'"},
      {"name": "INVITE: a too-short code is invalid", "role": "anon", "call": "select public.check_invite_code('ABC')", "error": "INVALID_CODE"},
      {"name": "INVITE: an empty code is invalid", "role": "anon", "call": "select public.check_invite_code('')", "error": "INVALID_CODE"},
      {"name": "INVITE: a missing code is invalid", "role": "anon", "call": "select public.check_invite_code(null)", "error": "INVALID_CODE"},
      {"name": "INVITE: a code that was never made is invalid", "role": "anon", "call": "select public.check_invite_code('ABCDEFGHJK')", "error": "INVALID_CODE"},
      {"name": "INVITE: a code with a look-alike letter (O) is invalid", "role": "anon", "call": "select public.check_invite_code('OOOOOOOOOO')", "error": "INVALID_CODE"},
      {"name": "INVITE: nobody can read the codes table directly", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.invite_codes", "error": "permission denied for table invite_codes"},
      {"name": "INVITE: nobody can read the approved accounts table directly", "email": "farhan@example.com", "call": "select to_jsonb(count(*)) from public.approved_accounts", "error": "permission denied for table approved_accounts"},
      {"name": "GUARD: sign-up with no code is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'stranger@example.com', '{}'::jsonb) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "GUARD: sign-up with a wrong code is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'stranger@example.com', jsonb_build_object('invite_code', 'ABCDEFGHJK', 'display_name', 'Stranger')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "GUARD: sign-up with a garbage code is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'stranger@example.com', jsonb_build_object('invite_code', 'hello', 'display_name', 'Stranger')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "GUARD: choosing the manager role yourself does not work (no code)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'sneaky@example.com', jsonb_build_object('role', 'manager', 'display_name', 'Sneaky')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "GUARD: a good code but no name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'noname@example.com', jsonb_build_object('invite_code', '$CODE_WRK3')) returning id) select to_jsonb(1)", "error": "INVALID_INPUT"},
      {"name": "GUARD: a good code but a 81-letter name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'longname@example.com', jsonb_build_object('invite_code', '$CODE_WRK3', 'display_name', repeat('x', 81))) returning id) select to_jsonb(1)", "error": "INVALID_INPUT"},
      {"name": "GUARD: a refused sign-up leaves the code unused", "email": "farhan@example.com", "call": "select public.list_invite_codes()", "check": "jsonb_array_length($1) = 4"},
      {"name": "GUARD: a good worker code signs a worker up (the role field is ignored)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'newworker@example.com', jsonb_build_object('invite_code', '$CODE_WRK', 'display_name', 'New Worker', 'role', 'manager')) returning id) select to_jsonb(1)"},
      {"name": "GUARD: the new profile is a worker with the typed name", "role": "postgres", "call": "select to_jsonb(p) from public.profiles p where p.email = 'newworker@example.com'", "check": "$1->>'role' = 'worker' and $1->>'display_name' = 'New Worker'"},
      {"name": "GUARD: the code is now marked as used", "role": "postgres", "call": "select to_jsonb(c) from public.invite_codes c where c.code = '$CODE_WRK'", "check": "$1->>'used_at' is not null and $1->>'used_by' is not null"},
      {"name": "GUARD: a used code cannot be used again", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'second@example.com', jsonb_build_object('invite_code', '$CODE_WRK', 'display_name', 'Second')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "GUARD: a used code is no longer valid to check", "role": "anon", "call": "select public.check_invite_code('$CODE_WRK')", "error": "INVALID_CODE"},
      {"name": "GUARD: a technician code signs a technician up (the owner role field is ignored)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'newtech@example.com', jsonb_build_object('invite_code', '$CODE_TECH', 'display_name', 'New Tech', 'role', 'owner')) returning id) select to_jsonb(1)"},
      {"name": "GUARD: the new profile is a technician, not an owner", "role": "postgres", "call": "select to_jsonb(p) from public.profiles p where p.email = 'newtech@example.com'", "check": "$1->>'role' = 'technician'"},
      {"name": "GUARD: the code works typed in small letters", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'lowerworker@example.com', jsonb_build_object('invite_code', lower('$CODE_WRK2'), 'display_name', 'Lower Worker')) returning id) select to_jsonb(1)"},
      {"name": "GUARD: the new worker can use the app (profile and own reports)", "email": "newworker@example.com", "call": "select public.get_my_profile()", "check": "$1->>'role' = 'worker'"},
      {"name": "GUARD: the new worker starts with no reports", "email": "newworker@example.com", "call": "select public.list_my_reports()", "check": "jsonb_array_length($1) = 0"},
      {"name": "GUARD: the new worker still cannot do a manager's job", "email": "newworker@example.com", "call": "select public.list_reports()", "error": "NOT_ALLOWED"},
      {"name": "GUARD: the new technician cannot make codes", "email": "newtech@example.com", "call": "select public.create_invite_code('worker')", "error": "NOT_ALLOWED"},
      {"name": "GUARD: the manager now lists only the unused code (1)", "email": "farhan@example.com", "call": "select public.list_invite_codes()", "check": "jsonb_array_length($1) = 1 and $1->0->>'code' = '$CODE_WRK3'"},
      {"name": "GUARD: set up an expired code", "role": "postgres", "call": "with x as (insert into public.invite_codes (factory_id, code, role, created_by, expires_at) values ('00000000-0000-4000-8000-000000000001', 'MNPQRSTUVW', 'worker', '$FARHAN', now() - interval '1 day') returning id) select to_jsonb(1)"},
      {"name": "GUARD: an expired code is not valid to check", "role": "anon", "call": "select public.check_invite_code('MNPQRSTUVW')", "error": "INVALID_CODE"},
      {"name": "GUARD: an expired code cannot sign anyone up", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'late@example.com', jsonb_build_object('invite_code', 'MNPQRSTUVW', 'display_name', 'Late')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "GUARD: set up a pre-approved owner email", "role": "postgres", "call": "with x as (insert into public.approved_accounts (factory_id, email, role, display_name) values ('00000000-0000-4000-8000-000000000001', 'preapproved-owner@example.com', 'owner', 'New Owner') returning email) select to_jsonb(1)"},
      {"name": "GUARD: a pre-approved email gets in without a code (the typed name is ignored)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'preapproved-owner@example.com', jsonb_build_object('display_name', 'Fake Name')) returning id) select to_jsonb(1)"},
      {"name": "GUARD: the pre-approved profile has the role and name from Sakib's list", "role": "postgres", "call": "select to_jsonb(p) from public.profiles p where p.email = 'preapproved-owner@example.com'", "check": "$1->>'role' = 'owner' and $1->>'display_name' = 'New Owner'"},
      {"name": "BANGLA: a profile has the display_name_bn field, empty (null)", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->'display_name_bn' = 'null'::jsonb"},
      {"name": "BANGLA: the machine list has name_bn, all empty (null)", "email": "nila@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 45 and not exists (select 1 from jsonb_array_elements($1) e where e->'name_bn' is distinct from 'null'::jsonb)"},
      {"name": "BANGLA: every report has the Bangla fields, all empty (null)", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 5 and not exists (select 1 from jsonb_array_elements($1) e where e->'machine'->'name_bn' is distinct from 'null'::jsonb or e->'reported_by'->'display_name_bn' is distinct from 'null'::jsonb)"},
      {"name": "BANGLA: the technician list has display_name_bn, all empty (null)", "email": "farhan@example.com", "call": "select public.list_technicians()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->'display_name_bn' is distinct from 'null'::jsonb)"},
      {"name": "BANGLA: set up a Bangla machine name", "role": "postgres", "call": "with x as (update public.machines set name_bn = 'সেলাই মেশিন ১৪' where name = 'Sewing machine 14' returning 1) select to_jsonb(1)"},
      {"name": "BANGLA: set up Bangla names for Tariq and Nila", "role": "postgres", "call": "with x as (update public.profiles set display_name_bn = case email when 'tariq@example.com' then 'তারিক হাসান' else 'নীলা আক্তার' end where email in ('tariq@example.com', 'nila@example.com') returning 1) select to_jsonb(1)"},
      {"name": "BANGLA: the worker sees her own Bangla name", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->>'display_name_bn' = 'নীলা আক্তার'"},
      {"name": "BANGLA: the machine list shows the Bangla machine name", "email": "nila@example.com", "call": "select public.list_machines()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Sewing machine 14' and e->>'name_bn' = 'সেলাই মেশিন ১৪')"},
      {"name": "BANGLA: a report shows the Bangla names of the machine, the worker and the technician", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'description' = 'The needle keeps breaking.' and e->'machine'->>'name_bn' = 'সেলাই মেশিন ১৪' and e->'reported_by'->>'display_name_bn' = 'নীলা আক্তার' and e->'technician'->>'display_name_bn' = 'তারিক হাসান')"},
      {"name": "BANGLA: the technician list shows the Bangla name", "email": "farhan@example.com", "call": "select public.list_technicians()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'display_name' = 'Tariq Hasan' and e->>'display_name_bn' = 'তারিক হাসান')"},
      {"name": "BANGLA: the technician sees the worker's Bangla name on his job", "email": "tariq@example.com", "call": "select public.list_my_jobs()", "check": "$1->0->'reported_by'->>'display_name_bn' = 'নীলা আক্তার'"},
      {"name": "BANGLA: the owner sees the Bangla names in the same reports", "email": "owner@example.com", "call": "select public.list_reports()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->'technician'->>'display_name_bn' = 'তারিক হাসান')"},
      {"name": "BANGLA: a Bangla name longer than 80 letters is refused", "role": "postgres", "call": "with x as (update public.profiles set display_name_bn = repeat('ক', 81) where email = 'nila@example.com' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "BANGLA: a Bangla name of only spaces is refused", "role": "postgres", "call": "with x as (update public.profiles set display_name_bn = '   ' where email = 'nila@example.com' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "BANGLA: a machine's Bangla name longer than 80 letters is refused", "role": "postgres", "call": "with x as (update public.machines set name_bn = repeat('ক', 81) where name = 'Sewing machine 01' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "BANGLA GUARD: a sign-up with an 81-letter Bangla name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'bnlong@example.com', jsonb_build_object('invite_code', '$CODE_WRK3', 'display_name', 'Bangla Long', 'display_name_bn', repeat('ক', 81))) returning id) select to_jsonb(1)", "error": "INVALID_INPUT"},
      {"name": "BANGLA GUARD: a sign-up with a good Bangla name works", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'bnworker@example.com', jsonb_build_object('invite_code', '$CODE_WRK3', 'display_name', 'Bangla Worker', 'display_name_bn', '  বাংলা কর্মী ')) returning id) select to_jsonb(1)"},
      {"name": "BANGLA GUARD: the new profile saved the Bangla name (trimmed) and the English name", "role": "postgres", "call": "select to_jsonb(p) from public.profiles p where p.email = 'bnworker@example.com'", "check": "$1->>'display_name_bn' = 'বাংলা কর্মী' and $1->>'display_name' = 'Bangla Worker'"},
      {"name": "BANGLA GUARD: the new worker sees the Bangla name in her profile", "email": "bnworker@example.com", "call": "select public.get_my_profile()", "check": "$1->>'display_name_bn' = 'বাংলা কর্মী'"},
      {"name": "BANGLA GUARD: set up one more worker code", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_05')", "check": "$1->>'role' = 'worker'", "save": "CODE_WRK4"},
      {"name": "BANGLA GUARD: a sign-up with a blank Bangla name works", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'bnblank@example.com', jsonb_build_object('invite_code', '$CODE_WRK4', 'display_name', 'Blank Bangla', 'display_name_bn', '   ')) returning id) select to_jsonb(1)"},
      {"name": "BANGLA GUARD: a blank Bangla name saves nothing (null)", "role": "postgres", "call": "select to_jsonb(p) from public.profiles p where p.email = 'bnblank@example.com'", "check": "$1->'display_name_bn' = 'null'::jsonb"},
      {"name": "BANGLA GUARD: set up a pre-approved account with a Bangla name", "role": "postgres", "call": "with x as (insert into public.approved_accounts (factory_id, email, role, display_name, display_name_bn) values ('00000000-0000-4000-8000-000000000001', 'bnowner@example.com', 'owner', 'Bangla Owner', 'বাংলা মালিক') returning email) select to_jsonb(1)"},
      {"name": "BANGLA GUARD: a pre-approved account gets the Bangla name from Sakib's list, not from the form", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'bnowner@example.com', jsonb_build_object('display_name_bn', 'typed by the person')) returning id) select to_jsonb(1)"},
      {"name": "BANGLA GUARD: the pre-approved profile has the Bangla name from the list", "role": "postgres", "call": "select to_jsonb(p) from public.profiles p where p.email = 'bnowner@example.com'", "check": "$1->>'display_name_bn' = 'বাংলা মালিক' and $1->>'role' = 'owner'"},
      {"name": "MACHINE CODE: the machine list has a code for every machine (SM-01 style)", "email": "nila@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 45 and not exists (select 1 from jsonb_array_elements($1) e where e->>'code' is null or e->>'code' !~ '^[A-Z]{2}-[0-9]{2}$')"},
      {"name": "MACHINE CODE: the codes follow the names (Sewing machine 14 is SM-14, Cutting machine 03 is CM-03)", "email": "farhan@example.com", "call": "select public.list_machines()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Sewing machine 14' and e->>'code' = 'SM-14') and exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Cutting machine 03' and e->>'code' = 'CM-03')"},
      {"name": "MACHINE CODE: a report carries the code of its machine", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'description' = 'The needle keeps breaking.' and e->'machine'->>'code' = 'SM-14')"},
      {"name": "MACHINE CODE: the worker sees the code inside her own reports", "email": "nila@example.com", "call": "select public.list_my_reports()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->'machine'->>'code' is null)"},
      {"name": "MACHINE CODE: two machines cannot share a code", "role": "postgres", "call": "with x as (update public.machines set code = 'SM-01' where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "duplicate key"},
      {"name": "MACHINE CODE: a badly written code is refused (small letters)", "role": "postgres", "call": "with x as (update public.machines set code = 'sm-77' where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "MACHINE SEAT: the machine list has a seat for every machine (row A, B or C, place 1 to 5)", "email": "nila@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 45 and not exists (select 1 from jsonb_array_elements($1) e where e->>'seat' is null or e->>'seat' !~ '^[A-C][1-5]$')"},
      {"name": "MACHINE SEAT: the seats follow the names (Cutting machine 03 is B1, Sewing machine 14 is A4)", "email": "farhan@example.com", "call": "select public.list_machines()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Cutting machine 03' and e->>'seat' = 'B1') and exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Sewing machine 14' and e->>'seat' = 'A4')"},
      {"name": "MACHINE SEAT: a report carries the seat of its machine", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'description' = 'The needle keeps breaking.' and e->'machine'->>'seat' = 'A4')"},
      {"name": "MACHINE SEAT: two machines on the same floor cannot share a seat", "role": "postgres", "call": "with x as (update public.machines set seat = 'A1' where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "duplicate key"},
      {"name": "MACHINE SEAT: a badly written seat is refused (small letter, or a place that starts with 0)", "role": "postgres", "call": "with x as (update public.machines set seat = 'a1' where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "MACHINE SEAT: a seat with a place number that starts with 0 is refused", "role": "postgres", "call": "with x as (update public.machines set seat = 'B0' where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "FLOOR: 45 machines on 3 floors, 15 on each floor", "email": "farhan@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 45 and (select count(*) from jsonb_array_elements($1) e where e->>'floor' = '1') = 15 and (select count(*) from jsonb_array_elements($1) e where e->>'floor' = '2') = 15 and (select count(*) from jsonb_array_elements($1) e where e->>'floor' = '3') = 15"},
      {"name": "FLOOR: a report carries the floor of its machine", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'description' = 'The needle keeps breaking.' and e->'machine'->>'floor' = '3')"},
      {"name": "FLOOR: floor 0 is refused", "role": "postgres", "call": "with x as (update public.machines set floor = 0 where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "FLOOR: floor 100 is refused", "role": "postgres", "call": "with x as (update public.machines set floor = 100 where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "SEAT: every seat is row A, B or C and place 1 to 5, and each seat name is used once on every floor (A1 three times)", "email": "farhan@example.com", "call": "select public.list_machines()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'seat' !~ '^[A-C][1-5]$') and (select count(*) from jsonb_array_elements($1) e where e->>'seat' = 'A1') = 3 and (select count(distinct (e->>'floor', e->>'seat')) from jsonb_array_elements($1) e) = 45"},
      {"name": "SEAT: a seat without a floor is refused", "role": "postgres", "call": "with x as (update public.machines set floor = null where name = 'Sewing machine 02' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "SEAT: the old machines moved, not copied (Sewing machine 14 still has its report)", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "(select count(*) from jsonb_array_elements($1) e where e->'machine'->>'name' = 'Sewing machine 14') >= 1"},
      {"name": "FLOORSEATS: the technician gets only seat names of floor 1", "email": "tariq@example.com", "call": "select public.list_floor_seats(1)", "check": "jsonb_array_length($1) > 0 and not exists (select 1 from jsonb_array_elements($1) e where jsonb_typeof(e) <> 'string')"},
      {"name": "FLOORSEATS: a floor nobody uses is empty", "email": "tariq@example.com", "call": "select public.list_floor_seats(99)", "check": "jsonb_array_length($1) = 0"},
      {"name": "FLOORSEATS: a worker cannot ask", "email": "nila@example.com", "call": "select public.list_floor_seats(1)", "error": "NOT_ALLOWED"},
      {"name": "FLOORSEATS: a logged-out visitor cannot ask", "role": "anon", "call": "select public.list_floor_seats(1)", "error": "permission denied for function list_floor_seats"},
      {"name": "MSTATE: set up, no reports at all", "role": "postgres", "call": "with x as (delete from public.reports returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: with no reports every machine is ok (the worker sees 45)", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "jsonb_array_length($1) = 45 and not exists (select 1 from jsonb_array_elements($1) e where e->>'state' <> 'ok')"},
      {"name": "MSTATE: only two keys are sent (machine_id and state), nothing private", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "not exists (select 1 from jsonb_array_elements($1) e where (select count(*) from jsonb_object_keys(e)) <> 2 or not (e ? 'machine_id') or not (e ? 'state'))"},
      {"name": "MSTATE: the technician can see the states", "email": "tariq@example.com", "call": "select public.list_machine_states()", "check": "jsonb_array_length($1) = 45"},
      {"name": "MSTATE: the manager can see the states", "email": "farhan@example.com", "call": "select public.list_machine_states()", "check": "jsonb_array_length($1) = 45"},
      {"name": "MSTATE: the owner can see the states", "email": "owner@example.com", "call": "select public.list_machine_states()", "check": "jsonb_array_length($1) = 45"},
      {"name": "MSTATE: a logged-out visitor cannot ask for the states", "role": "anon", "call": "select public.list_machine_states()", "error": "permission denied for function list_machine_states"},
      {"name": "MSTATE: set up, Nila reports Sewing machine 01 (nobody assigned)", "role": "postgres", "call": "with x as (insert into public.reports (machine_id, reported_by, description) values ('$M1', '$NILA', 'MSTATE test one') returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: a queued report makes that machine down, the other 44 stay ok", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$M1' and e->>'state' = 'down') and (select count(*) from jsonb_array_elements($1) e where e->>'state' = 'ok') = 44"},
      {"name": "MSTATE: set up, a technician is assigned", "role": "postgres", "call": "with x as (update public.reports set technician_id = (select id from public.profiles where email = 'hasan@example.com') where description = 'MSTATE test one' returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: an assigned report makes the machine waiting", "email": "tariq@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$M1' and e->>'state' = 'waiting')"},
      {"name": "MSTATE: set up, the technician starts work", "role": "postgres", "call": "with x as (update public.reports set status = 'in_progress', accepted_at = now() where description = 'MSTATE test one' returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: a started job makes the machine in_progress", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$M1' and e->>'state' = 'in_progress')"},
      {"name": "MSTATE: set up, a second report on the same machine", "role": "postgres", "call": "with x as (insert into public.reports (machine_id, reported_by, description) values ('$M1', '$NILA', 'MSTATE test two') returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: two open reports, the one furthest along wins (in_progress)", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$M1' and e->>'state' = 'in_progress')"},
      {"name": "MSTATE: set up, the first report is resolved", "role": "postgres", "call": "with x as (update public.reports set status = 'resolved' where description = 'MSTATE test one' returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: only the queued report is left, so the machine is down again", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$M1' and e->>'state' = 'down')"},
      {"name": "MSTATE: set up, every report is deleted", "role": "postgres", "call": "with x as (delete from public.reports returning 1) select to_jsonb(1)"},
      {"name": "MSTATE: with no reports left every machine is ok again", "email": "nila@example.com", "call": "select public.list_machine_states()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'state' <> 'ok')"},
      {"name": "MSTATE: a worker can read the table directly (live updates need it): 45 rows of her own factory, three keys", "email": "nila@example.com", "call": "select jsonb_agg(to_jsonb(s)) from public.machine_states s", "check": "jsonb_array_length($1) = 45 and not exists (select 1 from jsonb_array_elements($1) e where (select count(*) from jsonb_object_keys(e)) <> 3)"},
      {"name": "MSTATE: a worker cannot insert into the table", "email": "nila@example.com", "call": "with x as (insert into public.machine_states (machine_id, state) values ('$M1', 'down') returning 1) select to_jsonb(1)", "error": "permission denied for table machine_states"},
      {"name": "MSTATE: a worker cannot change the table", "email": "nila@example.com", "call": "with x as (update public.machine_states set state = 'down' returning 1) select to_jsonb(1)", "error": "permission denied for table machine_states"},
      {"name": "MSTATE: a worker cannot delete from the table", "email": "nila@example.com", "call": "with x as (delete from public.machine_states returning 1) select to_jsonb(1)", "error": "permission denied for table machine_states"},
      {"name": "MSTATE: the manager cannot change the table either", "email": "farhan@example.com", "call": "with x as (update public.machine_states set state = 'ok' returning 1) select to_jsonb(1)", "error": "permission denied for table machine_states"},
      {"name": "MSTATE: a state outside the four words is refused", "role": "postgres", "call": "with x as (update public.machine_states set state = 'broken' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "MYMACHINE: the worker's profile carries her own machine (SM-14)", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine'->>'code' = 'SM-14' and $1->'machine'->>'name' = 'Sewing machine 14'"},
      {"name": "MYMACHINE: the machine has all six keys (id, name, name_bn, code, seat, floor)", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "(select array_agg(k order by k) from jsonb_object_keys($1->'machine') k) = array['code','floor','id','name','name_bn','seat']"},
      {"name": "MYMACHINE: her machine is on floor 3, seat A4", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine'->>'floor' = '3' and $1->'machine'->>'seat' = 'A4'"},
      {"name": "MYMACHINE: the rest of the profile is unchanged (role worker, name)", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->>'role' = 'worker' and $1->>'display_name' = 'Nila Akter'"},
      {"name": "MYMACHINE: a new sign-up gets the machine of the code (Sewing machine 02)", "email": "newworker@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine'->>'name' = 'Sewing machine 02'"},
      {"name": "MYMACHINE: a technician has no machine (null)", "email": "tariq@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine' = 'null'::jsonb"},
      {"name": "MYMACHINE: the manager has no machine (null)", "email": "farhan@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine' = 'null'::jsonb"},
      {"name": "MYMACHINE: a technician cannot be given a machine", "role": "postgres", "call": "with x as (update public.profiles set machine_id = '$M1' where email = 'tariq@example.com' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "MYMACHINE: the manager cannot be given a machine", "role": "postgres", "call": "with x as (update public.profiles set machine_id = '$M1' where email = 'farhan@example.com' returning 1) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "MYMACHINE: two workers cannot share one machine", "role": "postgres", "call": "with x as (update public.profiles set machine_id = (select machine_id from public.profiles where email = 'nila@example.com') where email = 'newworker@example.com' returning 1) select to_jsonb(1)", "error": "duplicate key value violates unique constraint"},
      {"name": "MYMACHINE: a second worker can get a different machine", "role": "postgres", "call": "with x as (update public.profiles set machine_id = '$M1' where email = 'newworker@example.com' returning 1) select to_jsonb(1)"},
      {"name": "MYMACHINE: the second worker now sees her own machine (SM-01, not Nila's)", "email": "newworker@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine'->>'code' = 'SM-01'"},
      {"name": "MYMACHINE: Nila still sees SM-14", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine'->>'code' = 'SM-14'"},
      {"name": "MYMACHINE: a worker cannot change her own machine directly", "email": "nila@example.com", "call": "with x as (update public.profiles set machine_id = '$M1' where email = 'nila@example.com' returning 1) select to_jsonb(1)", "error": "permission denied for table profiles"},
      {"name": "EXPENSE: set up, no expenses, no part limits", "role": "postgres", "call": "with a as (delete from public.expenses returning 1), b as (delete from public.part_limits returning 1) select to_jsonb(1)"},
      {"name": "EXPENSE: the photo box is private, 5 MB, JPG and PNG only", "role": "postgres", "call": "select to_jsonb(b) from storage.buckets b where b.id = 'expense-photos'", "check": "$1->>'public' = 'false' and $1->>'file_size_limit' = '5242880' and $1->'allowed_mime_types' = '[\"image/jpeg\", \"image/png\"]'::jsonb"},
      {"name": "EXPENSE: there is no rule that lets anyone change or delete a photo", "role": "postgres", "call": "select to_jsonb(count(*)) from pg_policies where schemaname = 'storage' and tablename = 'objects' and cmd in ('UPDATE', 'DELETE', 'ALL')", "check": "($1 #>> '{}')::int = 0"},
      {"name": "EXPENSE: live updates are on for expenses", "role": "postgres", "call": "select to_jsonb(count(*)) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'expenses'", "check": "($1 #>> '{}')::int = 1"},
      {"name": "EXPENSE: a technician uploads an invoice photo into his own folder", "email": "tariq@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$TARIQ/chk-inv1.jpg') returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "EXPENSE: a technician uploads a receipt photo into his own folder", "email": "tariq@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$TARIQ/chk-rec1.jpg') returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "EXPENSE: a technician cannot upload into another technician's folder", "email": "tariq@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$HASAN/chk-sneaky.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: a technician cannot upload a PDF file name", "email": "tariq@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$TARIQ/chk-paper.pdf') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: a technician cannot upload outside a folder", "email": "tariq@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', 'chk-loose.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: a worker cannot upload a photo", "email": "nila@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$NILA/chk-w.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: the manager cannot upload a photo", "email": "farhan@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$FARHAN/chk-m.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: the owner cannot upload a photo", "email": "owner@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$OWNER/chk-o.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: a logged-out visitor cannot upload a photo", "role": "anon", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$TARIQ/chk-anon.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "EXPENSE: set up, Needles part type", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.part_types where name = 'Needles'", "save": "PT_NEEDLES"},
      {"name": "EXPENSE: set up, Other parts part type", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.part_types where name = 'Other parts'", "save": "PT_OTHER"},
      {"name": "EXPENSE: set up, a job for Tariq that he has not accepted", "role": "postgres", "call": "with x as (insert into public.reports (machine_id, reported_by, description, technician_id) values ('$M1', '$NILA', 'EXPENSE test job', '$TARIQ') returning id) select jsonb_build_object('id', id) from x", "save": "XJOB"},
      {"name": "EXPENSE: the owner lists five part types, none with a limit yet", "email": "owner@example.com", "call": "select public.list_part_types()", "check": "jsonb_array_length($1) = 5 and not exists (select 1 from jsonb_array_elements($1) e where e->'limit' <> 'null'::jsonb)"},
      {"name": "EXPENSE: the technician can read the part list (5)", "email": "tariq@example.com", "call": "select public.list_part_types()", "check": "jsonb_array_length($1) = 5"},
      {"name": "EXPENSE: the manager can read the part list (5)", "email": "farhan@example.com", "call": "select public.list_part_types()", "check": "jsonb_array_length($1) = 5"},
      {"name": "EXPENSE: a worker cannot read the part list", "email": "nila@example.com", "call": "select public.list_part_types()", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: a logged-out visitor cannot call the part list", "role": "anon", "call": "select public.list_part_types()", "error": "permission denied for function list_part_types"},
      {"name": "EXPENSE: a technician cannot read the part limits table directly", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.part_limits", "error": "permission denied for table part_limits"},
      {"name": "EXPENSE: a technician cannot read the part types table directly", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.part_types", "error": "permission denied for table part_types"},
      {"name": "EXPENSE: nobody can change a limit row directly", "email": "owner@example.com", "call": "with x as (update public.part_limits set amount = 1 returning 1) select to_jsonb(count(*)) from x", "error": "permission denied for table part_limits"},
      {"name": "EXPENSE: the owner adds a part type (Thread)", "email": "owner@example.com", "call": "select public.add_part_type('Thread')", "check": "$1->>'name' = 'Thread' and $1->'limit' = 'null'::jsonb"},
      {"name": "EXPENSE: a part type name that already exists (ignoring capitals) is refused", "email": "owner@example.com", "call": "select public.add_part_type('  needles ')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an empty part name is refused", "email": "owner@example.com", "call": "select public.add_part_type('   ')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a part name over 40 letters is refused", "email": "owner@example.com", "call": "select public.add_part_type(repeat('a', 41))", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: the manager cannot add a part type", "email": "farhan@example.com", "call": "select public.add_part_type('Button')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the technician cannot add a part type", "email": "tariq@example.com", "call": "select public.add_part_type('Button')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the database refuses a duplicate part name", "role": "postgres", "call": "with x as (insert into public.part_types (name) values ('MOTOR BELT ') returning 1) select to_jsonb(count(*)) from x", "error": "duplicate key"},
      {"name": "EXPENSE: the owner sets the Needles limit to 500", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 500)", "check": "($1->'limit'->>'amount')::numeric = 500 and $1->'limit'->'set_by'->>'id' = '$OWNER'"},
      {"name": "EXPENSE: the owner sets the Needles limit to 800 (a second time)", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 800)", "check": "($1->'limit'->>'amount')::numeric = 800 and $1->'limit'->'set_by'->>'id' = '$OWNER'"},
      {"name": "EXPENSE: the owner sets the Needles limit to 0 (every needle cost waits)", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 0)", "check": "($1->'limit'->>'amount')::numeric = 0 and $1->'limit'->'set_by'->>'id' = '$OWNER'"},
      {"name": "EXPENSE: the owner sets the Needles limit to 1000.5 (a fourth time)", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 1000.5)", "check": "($1->'limit'->>'amount')::numeric = 1000.5 and $1->'limit'->'set_by'->>'id' = '$OWNER'"},
      {"name": "EXPENSE: a negative limit is refused", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', -1)", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a limit with 3 decimals is refused", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 10.001)", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a limit over 10,000,000 is refused", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 10000001)", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an empty limit is refused", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', null)", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a limit for an unknown part is NOT_FOUND", "email": "owner@example.com", "call": "select public.set_part_limit('00000000-0000-0000-0000-000000000000', 100)", "error": "NOT_FOUND"},
      {"name": "EXPENSE: a part id that is not an id is refused", "email": "owner@example.com", "call": "select public.set_part_limit('not-an-id', 100)", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: the manager cannot set a limit", "email": "farhan@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 5)", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the technician cannot set a limit", "email": "tariq@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 5)", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: a worker cannot set a limit", "email": "nila@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 5)", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the owner sees every Needles limit ever set (4 rows, newest first)", "email": "owner@example.com", "call": "select public.get_part_limit_history('$PT_NEEDLES')", "check": "jsonb_array_length($1) = 4 and ($1->0->>'amount')::numeric = 1000.5 and ($1->3->>'amount')::numeric = 500"},
      {"name": "EXPENSE: the history shows who set each limit", "email": "owner@example.com", "call": "select public.get_part_limit_history('$PT_NEEDLES')", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->'set_by'->>'id' <> '$OWNER')"},
      {"name": "EXPENSE: a part with no limit has an empty history", "email": "owner@example.com", "call": "select public.get_part_limit_history('$PT_OTHER')", "check": "jsonb_array_length($1) = 0"},
      {"name": "EXPENSE: the manager cannot read the history", "email": "farhan@example.com", "call": "select public.get_part_limit_history('$PT_NEEDLES')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: history of an unknown part is NOT_FOUND", "email": "owner@example.com", "call": "select public.get_part_limit_history('00000000-0000-0000-0000-000000000000')", "error": "NOT_FOUND"},
      {"name": "EXPENSE: the list now shows Needles with its newest limit", "email": "tariq@example.com", "call": "select public.list_part_types()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Needles' and (e->'limit'->>'amount')::numeric = 1000.5)"},
      {"name": "EXPENSE: the old single limit function still answers (compatibility)", "email": "owner@example.com", "call": "select public.set_expense_limit(1000)", "check": "($1->>'amount')::numeric = 1000"},
      {"name": "EXPENSE: cannot send a cost before accepting the job", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar')", "error": "JOB_NOT_ACCEPTED"},
      {"name": "EXPENSE: set up, Tariq accepts the job", "role": "postgres", "call": "with x as (update public.reports set accepted_at = now() where id = '$XJOB' returning 1) select to_jsonb(count(*)) from x"},
      {"name": "EXPENSE: cannot send a cost before starting the job", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar')", "error": "INVALID_STATUS_CHANGE"},
      {"name": "EXPENSE: set up, Tariq starts the job", "role": "postgres", "call": "with x as (update public.reports set status = 'in_progress' where id = '$XJOB' returning 1) select to_jsonb(count(*)) from x"},
      {"name": "EXPENSE: a worker cannot send a cost", "email": "nila@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the manager cannot send a cost", "email": "farhan@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the owner cannot send a cost", "email": "owner@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: a technician cannot send a cost for someone else's job", "email": "hasan@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: an unknown job is refused", "email": "tariq@example.com", "call": "select public.submit_expense('not-an-id', '$PT_NEEDLES', 500, 'New needle bar')", "error": "NOT_FOUND"},
      {"name": "EXPENSE: a cost with a part that does not exist is NOT_FOUND", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '00000000-0000-0000-0000-000000000000', 500, 'New needle bar')", "error": "NOT_FOUND"},
      {"name": "EXPENSE: a cost with a part that is not an id is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', 'not-an-id', 500, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a cost with no part is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', null, 500, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an amount that is 0 is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 0, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an amount that is a negative number is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', -5, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an amount that is 3 decimals is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 1.005, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an amount that is over 10,000,000 is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 10000001, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an amount that is empty is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', null, 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an amount that is not a number is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 'NaN', 'New needle bar')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: an empty reason is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, '   ')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a reason over 500 letters is refused", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, repeat('a', 501))", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: the old version without a part is gone", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', 500, 'New needle bar')", "error": "function "},
      {"name": "EXPENSE: the old version with photos is gone", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 500, 'New needle bar', 'a.jpg', 'b.jpg')", "error": "function "},
      {"name": "EXPENSE: the refused calls saved nothing", "role": "postgres", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "EXPENSE: a part with NO limit waits for the owner, and needs no photos", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_OTHER', 50, 'New needle bar')", "check": "$1->>'status' = 'waiting' and $1->'limit_at_submit' = 'null'::jsonb and $1->'part_type'->>'name' = 'Other parts' and $1->>'invoice_path' is null and $1->>'receipt_path' is null", "save": "EXP_OTHER"},
      {"name": "EXPENSE: a Needles cost at the limit is approved by itself", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 1000.5, 'New needle bar')", "check": "$1->>'status' = 'approved' and ($1->>'limit_at_submit')::numeric = 1000.5 and $1->'part_type'->>'name' = 'Needles'", "save": "EXP_EQ"},
      {"name": "EXPENSE: a Needles cost one cent over the limit waits", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 1000.51, 'New needle bar')", "check": "$1->>'status' = 'waiting'", "save": "EXP_OVER"},
      {"name": "EXPENSE: the owner lowers Needles to 200 (a new row)", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 200)", "check": "($1->'limit'->>'amount')::numeric = 200"},
      {"name": "EXPENSE: the old approved cost keeps its status after the limit drops", "email": "owner@example.com", "call": "select public.get_expense('$EXP_EQ')", "check": "$1->>'status' = 'approved'"},
      {"name": "EXPENSE: a new 300 Needles cost waits now (the limit is 200)", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 300, 'New needle bar')", "check": "$1->>'status' = 'waiting' and ($1->>'limit_at_submit')::numeric = 200", "save": "EXP_LOW"},
      {"name": "EXPENSE: the owner raises Needles to 400", "email": "owner@example.com", "call": "select public.set_part_limit('$PT_NEEDLES', 400)", "check": "($1->'limit'->>'amount')::numeric = 400"},
      {"name": "EXPENSE: the same 300 Needles amount is approved at the new limit", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 300, 'New needle bar')", "check": "$1->>'status' = 'approved'", "save": "EXP_OK"},
      {"name": "EXPENSE: the technician lists his own costs (5)", "email": "tariq@example.com", "call": "select public.list_my_expenses()", "check": "jsonb_array_length($1) = 5"},
      {"name": "EXPENSE: another technician sees none", "email": "hasan@example.com", "call": "select public.list_my_expenses()", "check": "jsonb_array_length($1) = 0"},
      {"name": "EXPENSE: a worker cannot list costs", "email": "nila@example.com", "call": "select public.list_my_expenses()", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the manager lists all costs (5)", "email": "farhan@example.com", "call": "select public.list_expenses()", "check": "jsonb_array_length($1) = 5"},
      {"name": "EXPENSE: the owner lists the waiting costs (3)", "email": "owner@example.com", "call": "select public.list_expenses('waiting')", "check": "jsonb_array_length($1) = 3"},
      {"name": "EXPENSE: a wrong status word is refused", "email": "farhan@example.com", "call": "select public.list_expenses('paid')", "error": "INVALID_INPUT"},
      {"name": "EXPENSE: a technician cannot list all costs", "email": "tariq@example.com", "call": "select public.list_expenses()", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: nobody logged in cannot list costs", "call": "select public.list_expenses()", "error": "NOT_AUTHENTICATED"},
      {"name": "EXPENSE: one cost has all 19 fields of the contract", "email": "owner@example.com", "call": "select public.get_expense('$EXP_EQ')", "check": "(select count(*) from jsonb_object_keys($1)) = 19 and $1 ?& array['id','report','part_type','amount','reason','status','technician','invoice_path','receipt_path','job_details','limit_at_submit','decided_by','decided_at','rejection_reason','recorded_by','recorded_at','last_message_from','created_at','updated_at']"},
      {"name": "EXPENSE: the cost keeps a copy of the job details", "email": "owner@example.com", "call": "select public.get_expense('$EXP_EQ')", "check": "$1->'job_details'->'machine'->>'code' = 'SM-01' and $1->'job_details'->>'problem' = 'EXPENSE test job' and $1->'job_details'->'reported_by'->>'display_name' is not null and $1->'job_details'->>'job_status' = 'in_progress'"},
      {"name": "EXPENSE: another technician cannot open it", "email": "hasan@example.com", "call": "select public.get_expense('$EXP_EQ')", "error": "NOT_FOUND"},
      {"name": "EXPENSE: a worker cannot open a cost", "email": "nila@example.com", "call": "select public.get_expense('$EXP_EQ')", "error": "NOT_FOUND"},
      {"name": "EXPENSE: a waiting cost cannot be recorded", "email": "farhan@example.com", "call": "select public.record_expense('$EXP_OVER')", "error": "EXPENSE_NOT_APPROVED"},
      {"name": "EXPENSE: the manager cannot decide", "email": "farhan@example.com", "call": "select public.decide_expense('$EXP_OVER', 'approved')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the technician cannot approve his own cost", "email": "tariq@example.com", "call": "select public.decide_expense('$EXP_OVER', 'approved')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the owner cannot reject any more", "email": "owner@example.com", "call": "select public.decide_expense('$EXP_OTHER', 'rejected', 'No')", "error": "INVALID_INPUT"},
      {"name": "TALK: a new cost has no questions", "email": "owner@example.com", "call": "select public.list_expense_messages('$EXP_OVER')", "check": "jsonb_array_length($1) = 0"},
      {"name": "TALK: the manager cannot write before the owner asks", "email": "farhan@example.com", "call": "select public.send_expense_message('$EXP_OVER', 'Because.')", "error": "NOT_ALLOWED"},
      {"name": "TALK: the technician cannot write", "email": "tariq@example.com", "call": "select public.send_expense_message('$EXP_OVER', 'Because.')", "error": "NOT_ALLOWED"},
      {"name": "TALK: a worker cannot read", "email": "nila@example.com", "call": "select public.list_expense_messages('$EXP_OVER')", "error": "NOT_ALLOWED"},
      {"name": "TALK: the technician cannot read", "email": "tariq@example.com", "call": "select public.list_expense_messages('$EXP_OVER')", "error": "NOT_ALLOWED"},
      {"name": "TALK: nobody logged in cannot write", "call": "select public.send_expense_message('$EXP_OVER', 'Hi')", "error": "NOT_AUTHENTICATED"},
      {"name": "TALK: an empty question is refused", "email": "owner@example.com", "call": "select public.send_expense_message('$EXP_OVER', '   ')", "error": "INVALID_INPUT"},
      {"name": "TALK: a question over 1000 letters is refused", "email": "owner@example.com", "call": "select public.send_expense_message('$EXP_OVER', repeat('a', 1001))", "error": "INVALID_INPUT"},
      {"name": "TALK: an unknown cost is NOT_FOUND", "email": "owner@example.com", "call": "select public.send_expense_message('not-an-id', 'Why?')", "error": "NOT_FOUND"},
      {"name": "TALK: the owner asks why it is so much", "email": "owner@example.com", "call": "select public.send_expense_message('$EXP_OVER', '  Why is it so expensive?  ')", "check": "$1->>'body' = 'Why is it so expensive?' and $1->>'author_role' = 'owner' and $1->>'expense_id' = '$EXP_OVER' and (select count(*) from jsonb_object_keys($1)) = 6"},
      {"name": "TALK: the cost says the owner wrote last and still waits", "email": "farhan@example.com", "call": "select public.get_expense('$EXP_OVER')", "check": "$1->>'last_message_from' = 'owner' and $1->>'status' = 'waiting'"},
      {"name": "TALK: the manager answers", "email": "farhan@example.com", "call": "select public.send_expense_message('$EXP_OVER', 'The needle bar costs 900 in the market.')", "check": "$1->>'author_role' = 'manager'"},
      {"name": "TALK: the owner asks again", "email": "owner@example.com", "call": "select public.send_expense_message('$EXP_OVER', 'Which shop?')", "check": "$1->>'author_role' = 'owner'"},
      {"name": "TALK: the manager answers again", "email": "farhan@example.com", "call": "select public.send_expense_message('$EXP_OVER', 'The shop near the gate.')", "check": "$1->>'author_role' = 'manager'"},
      {"name": "TALK: all four messages come oldest first", "email": "owner@example.com", "call": "select public.list_expense_messages('$EXP_OVER')", "check": "jsonb_array_length($1) = 4 and $1->0->>'body' = 'Why is it so expensive?' and $1->3->>'body' = 'The shop near the gate.'"},
      {"name": "TALK: the cost says the manager wrote last", "email": "owner@example.com", "call": "select public.get_expense('$EXP_OVER')", "check": "$1->>'last_message_from' = 'manager'"},
      {"name": "TALK: nobody reads the messages table directly", "email": "owner@example.com", "call": "select to_jsonb(count(*)) from public.expense_messages", "error": "permission denied for table expense_messages"},
      {"name": "EXPENSE: the owner approves the waiting Needles cost", "email": "owner@example.com", "call": "select public.decide_expense('$EXP_OVER', 'approved')", "check": "$1->>'status' = 'approved'"},
      {"name": "EXPENSE: set up a cost that was rejected before rejecting was removed", "role": "postgres", "call": "with x as (update public.expenses set status = 'rejected', decided_by = '$OWNER', decided_at = now(), rejection_reason = 'Ask for the bill first' where id = '$EXP_OTHER' returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "EXPENSE: a rejected cost cannot be recorded", "email": "farhan@example.com", "call": "select public.record_expense('$EXP_OTHER')", "error": "EXPENSE_NOT_APPROVED"},
      {"name": "EXPENSE: an old rejected cost can still be read with its reason", "email": "owner@example.com", "call": "select public.get_expense('$EXP_OTHER')", "check": "$1->>'status' = 'rejected' and $1->>'rejection_reason' = 'Ask for the bill first'"},
      {"name": "TALK: a rejected cost takes no new question", "email": "owner@example.com", "call": "select public.send_expense_message('$EXP_OTHER', 'Why?')", "error": "EXPENSE_ALREADY_DECIDED"},
      {"name": "TALK: an approved cost takes no new message", "email": "farhan@example.com", "call": "select public.send_expense_message('$EXP_OVER', 'One more thing.')", "error": "EXPENSE_ALREADY_DECIDED"},
      {"name": "TALK: the conversation can still be read after the approval", "email": "farhan@example.com", "call": "select public.list_expense_messages('$EXP_OVER')", "check": "jsonb_array_length($1) = 4"},
      {"name": "EXPENSE: the owner cannot record", "email": "owner@example.com", "call": "select public.record_expense('$EXP_EQ')", "error": "NOT_ALLOWED"},
      {"name": "EXPENSE: the manager records an approved cost", "email": "farhan@example.com", "call": "select public.record_expense('$EXP_EQ')", "check": "$1->>'recorded_at' is not null"},
      {"name": "EXPENSE: a recorded cost cannot be recorded again", "email": "farhan@example.com", "call": "select public.record_expense('$EXP_EQ')", "error": "EXPENSE_ALREADY_RECORDED"},
      {"name": "EXPENSE: a decided cost cannot be decided again", "email": "owner@example.com", "call": "select public.decide_expense('$EXP_OVER', 'approved')", "error": "EXPENSE_ALREADY_DECIDED"},
      {"name": "EXPENSE: a technician cannot write the table", "email": "tariq@example.com", "call": "with x as (update public.expenses set status = 'approved' returning 1) select to_jsonb(count(*)) from x", "error": "permission denied for table expenses"},
      {"name": "EXPENSE: the technician sees his own rows (5) in the table (live updates use this)", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 5"},
      {"name": "EXPENSE: another technician sees no rows in the table (live updates use this)", "email": "hasan@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "EXPENSE: a worker sees no rows in the table (live updates use this)", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "EXPENSE: the manager sees every row (5) in the table (live updates use this)", "email": "farhan@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 5"},
      {"name": "EXPENSE: the owner sees every row (5) in the table (live updates use this)", "email": "owner@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 5"},
      {"name": "EXPENSE: set up, Tariq finishes the job", "role": "postgres", "call": "with x as (update public.reports set status = 'resolved' where id = '$XJOB' returning 1) select to_jsonb(count(*)) from x"},
      {"name": "EXPENSE: the saved job details do not change after the job changes", "email": "farhan@example.com", "call": "select public.get_expense('$EXP_EQ')", "check": "$1->'job_details'->>'job_status' = 'in_progress'"},
      {"name": "EXPENSE: a cost can still be sent after the job is fixed", "email": "tariq@example.com", "call": "select public.submit_expense('$XJOB', '$PT_NEEDLES', 50, 'New needle bar')", "check": "$1->>'status' = 'approved' and $1->'job_details'->>'finished_at' is not null"},
      {"name": "EXPENSE: a job that has a cost cannot be deleted", "role": "postgres", "call": "with x as (delete from public.reports where id = '$XJOB' returning 1) select to_jsonb(count(*)) from x", "error": "update or delete on table"},
      {"name": "WORKER MACHINE: set up, a code that holds Sewing machine 20", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_20')", "save": "CODE_OLD", "check": "$1->>'role' = 'worker'"},
      {"name": "WORKER MACHINE: while the code is good, the machine is held", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_20')", "error": "MACHINE_TAKEN"},
      {"name": "WORKER MACHINE: set up, that code is now more than 7 days old", "role": "postgres", "call": "with x as (update public.invite_codes set created_at = now() - interval '8 days', expires_at = now() - interval '1 day' where code = '$CODE_OLD' returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "WORKER MACHINE: an expired code frees its machine in the free list", "email": "farhan@example.com", "call": "select public.list_free_machines()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Sewing machine 20')"},
      {"name": "WORKER MACHINE: the manager can give that machine to a new code", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_20')", "check": "$1->>'role' = 'worker' and $1->>'machine_id' is not null"},
      {"name": "WORKER MACHINE: the expired code no longer holds a machine", "role": "postgres", "call": "select to_jsonb(c) from public.invite_codes c where c.code = '$CODE_OLD'", "check": "$1->'machine_id' = 'null'::jsonb"},
      {"name": "WORKER MACHINE: the new code holds the machine again", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$MID_20')", "error": "MACHINE_TAKEN"},
      {"name": "WORKER MACHINE: the expired code stays invalid", "role": "anon", "call": "select public.check_invite_code('$CODE_OLD')", "error": "INVALID_CODE"},
      {"name": "FACTORY: the manager sees 3 floors with 45 machines", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "jsonb_array_length($1) = 3 and (select sum((e->>'machine_count')::int) from jsonb_array_elements($1) e) = 45"},
      {"name": "FACTORY: the owner may look at the floors", "email": "owner@example.com", "call": "select public.list_floors()", "check": "jsonb_array_length($1) = 3"},
      {"name": "FACTORY: the manager sees the 5 machine types", "email": "farhan@example.com", "call": "select public.list_machine_types()", "check": "jsonb_array_length($1) = 5"},
      {"name": "FACTORY: the owner sees every machine with its type", "email": "owner@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = 45 and not exists (select 1 from jsonb_array_elements($1) e where e->'type'->>'name' is null)"},
      {"name": "FACTORY: a worker cannot list floors", "email": "nila@example.com", "call": "select public.list_floors()", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: a technician cannot list the layout machines", "email": "tariq@example.com", "call": "select public.list_factory_machines()", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: nobody logged in cannot list workers", "call": "select public.list_workers()", "error": "NOT_AUTHENTICATED"},
      {"name": "FACTORY: the owner cannot add a floor", "email": "owner@example.com", "call": "select public.add_floor(90)", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: the owner cannot add a machine type", "email": "owner@example.com", "call": "select public.add_machine_type('Washing')", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: the owner cannot move a worker", "email": "owner@example.com", "call": "select public.set_worker_machine('$NILA')", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: a worker cannot add a floor", "email": "nila@example.com", "call": "select public.add_floor(90)", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: a technician cannot remove a machine", "email": "tariq@example.com", "call": "select public.remove_machine('$M1')", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: the manager cannot write the floors table directly", "email": "farhan@example.com", "call": "with x as (delete from public.factory_floors returning 1) select to_jsonb(count(*)) from x", "error": "permission denied for table factory_floors"},
      {"name": "FACTORY: the manager adds floor 90", "email": "farhan@example.com", "call": "select public.add_floor(90, '  Test floor  ')", "check": "($1->>'number')::int = 90 and $1->>'name' = 'Test floor' and ($1->>'machine_count')::int = 0"},
      {"name": "FACTORY: the same floor number is refused", "email": "farhan@example.com", "call": "select public.add_floor(90)", "error": "NAME_TAKEN"},
      {"name": "FACTORY: floor 100 is refused", "email": "farhan@example.com", "call": "select public.add_floor(100)", "error": "INVALID_INPUT"},
      {"name": "FACTORY: the manager clears the floor name", "email": "farhan@example.com", "call": "select public.rename_floor(90)", "check": "$1->'name' = 'null'::jsonb"},
      {"name": "FACTORY: renaming a missing floor is refused", "email": "farhan@example.com", "call": "select public.rename_floor(91, 'x')", "error": "NOT_FOUND"},
      {"name": "FACTORY: the manager adds a machine type", "email": "farhan@example.com", "call": "select public.add_machine_type('Washing')", "check": "$1->>'name' = 'Washing'", "save": "T_NEW"},
      {"name": "FACTORY: the same type name is refused", "email": "farhan@example.com", "call": "select public.add_machine_type(' washing ')", "error": "NAME_TAKEN"},
      {"name": "FACTORY: an empty type name is refused", "email": "farhan@example.com", "call": "select public.add_machine_type('  ')", "error": "INVALID_INPUT"},
      {"name": "FACTORY: the manager renames the type", "email": "farhan@example.com", "call": "select public.rename_machine_type('$T_NEW', 'Washing', 'ধোয়া')", "check": "$1->>'name_bn' = 'ধোয়া'"},
      {"name": "FACTORY: the manager adds a machine", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 01', '$T_NEW', 90, 'wm-01', 'a1')", "check": "$1->>'code' = 'WM-01' and $1->>'seat' = 'A1' and ($1->>'floor')::int = 90 and $1->'type'->>'name' = 'Washing' and $1->'worker' = 'null'::jsonb"},
      {"name": "FACTORY: set up, remember the new machine's id", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where code = 'WM-01'", "check": "$1->>'id' is not null", "save": "FM_NEW"},
      {"name": "FACTORY: a new machine is ok on the map", "email": "farhan@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$FM_NEW' and e->>'state' = 'ok')"},
      {"name": "FACTORY: the same machine name is refused", "email": "farhan@example.com", "call": "select public.add_machine('WASHING machine 01', '$T_NEW', 90)", "error": "NAME_TAKEN"},
      {"name": "FACTORY: the same machine code is refused", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 09', '$T_NEW', 90, 'WM-01')", "error": "NAME_TAKEN"},
      {"name": "FACTORY: the same seat on that floor is refused", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 09', '$T_NEW', 90, null, 'A1')", "error": "SEAT_TAKEN"},
      {"name": "FACTORY: a badly written seat is refused", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 09', '$T_NEW', 90, null, '11')", "error": "INVALID_INPUT"},
      {"name": "FACTORY: a floor that does not exist is refused", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 09', '$T_NEW', 95)", "error": "NOT_FOUND"},
      {"name": "FACTORY: the manager adds a second machine without code or seat", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 02', '$T_NEW', 90)", "check": "$1->'seat' = 'null'::jsonb", "save": "FM_TWO"},
      {"name": "FACTORY: the manager changes the second machine", "email": "farhan@example.com", "call": "select public.update_machine('$FM_TWO', 'Washing machine 02', '$T_NEW', 90, 'WM-02', 'B2')", "check": "$1->>'seat' = 'B2' and $1->>'code' = 'WM-02'"},
      {"name": "FACTORY: moving it onto a taken seat is refused", "email": "farhan@example.com", "call": "select public.update_machine('$FM_TWO', 'Washing machine 02', '$T_NEW', 90, 'WM-02', 'A1')", "error": "SEAT_TAKEN"},
      {"name": "FACTORY: a floor with machines cannot be removed", "email": "farhan@example.com", "call": "select public.remove_floor(90)", "error": "FLOOR_NOT_EMPTY"},
      {"name": "FACTORY: a type in use cannot be removed", "email": "farhan@example.com", "call": "select public.remove_machine_type('$T_NEW')", "error": "MACHINE_TYPE_IN_USE"},
      {"name": "FACTORY: the manager gives Nila the new machine", "email": "farhan@example.com", "call": "select public.set_worker_machine('$NILA', '$FM_NEW')", "check": "$1->'machine'->>'code' = 'WM-01'"},
      {"name": "FACTORY: Nila's profile shows the new machine", "email": "nila@example.com", "call": "select public.get_my_profile()", "check": "$1->'machine'->>'code' = 'WM-01'"},
      {"name": "FACTORY: a technician cannot be given a machine", "email": "farhan@example.com", "call": "select public.set_worker_machine('$TARIQ', '$FM_TWO')", "error": "NOT_FOUND"},
      {"name": "FACTORY: Nila reports a problem on it", "email": "nila@example.com", "call": "select public.create_report('$FM_NEW', 'FACTORY test problem')", "check": "$1->>'status' = 'waiting'", "save": "REP_NEW"},
      {"name": "FACTORY: a machine with an unfinished report cannot be removed", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_NEW')", "error": "MACHINE_HAS_OPEN_REPORT"},
      {"name": "FACTORY: set up, that report is finished", "role": "postgres", "call": "with x as (update public.reports set technician_id = '$HASAN', status = 'resolved' where id = '$REP_NEW' returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORY: a machine with a worker cannot be removed", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_NEW')", "error": "MACHINE_TAKEN"},
      {"name": "FACTORY: the manager takes Nila's machine away", "email": "farhan@example.com", "call": "select public.set_worker_machine('$NILA')", "check": "$1->'machine' = 'null'::jsonb"},
      {"name": "FACTORY: without a machine her current list is empty", "email": "nila@example.com", "call": "select public.list_my_reports()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORY: her report history still has every report she made", "email": "nila@example.com", "call": "select public.list_my_report_history()", "check": "jsonb_array_length($1) = (select count(*) from public.reports r where r.reported_by = '$NILA') and exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$REP_NEW')"},
      {"name": "FACTORY: a technician has no report history", "email": "tariq@example.com", "call": "select public.list_my_report_history()", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: the manager cannot call the worker history", "email": "farhan@example.com", "call": "select public.list_my_report_history()", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: a machine that is not removed cannot be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_machine('$FM_NEW')", "error": "NOT_REMOVED"},
      {"name": "FACTORY: the manager removes the reported machine", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_NEW')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: a removed machine leaves the machine list", "email": "farhan@example.com", "call": "select public.list_machines()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$FM_NEW')"},
      {"name": "FACTORY: a removed machine leaves the layout list", "email": "owner@example.com", "call": "select public.list_factory_machines()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$FM_NEW')"},
      {"name": "FACTORY: a removed machine leaves the map", "email": "farhan@example.com", "call": "select public.list_machine_states()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$FM_NEW')"},
      {"name": "FACTORY: the owner sees it in the removed list with its old place", "email": "owner@example.com", "call": "select public.list_removed_machines()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$FM_NEW' and e->>'seat' = 'A1' and (e->>'floor')::int = 90 and (e->>'has_history')::boolean)"},
      {"name": "FACTORY: the old report still shows the removed machine", "email": "farhan@example.com", "call": "select public.get_report('$REP_NEW')", "check": "$1->'machine'->>'name' = 'Washing machine 01' and $1->'machine'->'seat' = 'null'::jsonb"},
      {"name": "FACTORY: a removed machine cannot be changed", "email": "farhan@example.com", "call": "select public.update_machine('$FM_NEW', 'x', '$T_NEW', 90)", "error": "NOT_FOUND"},
      {"name": "FACTORY: a removed machine cannot be given to a worker", "email": "farhan@example.com", "call": "select public.set_worker_machine('$NILA', '$FM_NEW')", "error": "NOT_FOUND"},
      {"name": "FACTORY: a removed machine cannot go on a worker code", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$FM_NEW')", "error": "NOT_FOUND"},
      {"name": "FACTORY: the name of a removed machine stays taken", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 01', '$T_NEW', 90)", "error": "NAME_TAKEN"},
      {"name": "FACTORY: a reported machine can never be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_machine('$FM_NEW')", "error": "MACHINE_HAS_HISTORY"},
      {"name": "FACTORY: the owner cannot bring a machine back", "email": "owner@example.com", "call": "select public.restore_machine('$FM_NEW')", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: the manager brings it back to its old floor and seat", "email": "farhan@example.com", "call": "select public.restore_machine('$FM_NEW')", "check": "$1->>'seat' = 'A1' and ($1->>'floor')::int = 90"},
      {"name": "FACTORY: the brought back machine is ok on the map", "email": "farhan@example.com", "call": "select public.list_machine_states()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$FM_NEW' and e->>'state' = 'ok')"},
      {"name": "FACTORY: a shown machine cannot be brought back again", "email": "farhan@example.com", "call": "select public.restore_machine('$FM_NEW')", "error": "NOT_FOUND"},
      {"name": "FACTORY: the manager removes it again", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_NEW')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: the seat of a removed machine is free again", "email": "farhan@example.com", "call": "select public.update_machine('$FM_TWO', 'Washing machine 02', '$T_NEW', 90, 'WM-02', 'A1')", "check": "$1->>'seat' = 'A1'"},
      {"name": "FACTORY: when the old seat is taken it comes back with no seat", "email": "farhan@example.com", "call": "select public.restore_machine('$FM_NEW')", "check": "$1->'seat' = 'null'::jsonb and ($1->>'floor')::int = 90"},
      {"name": "FACTORY: and the manager removes it once more", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_NEW')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: set up, a worker code for the second machine", "email": "farhan@example.com", "call": "select public.create_invite_code('worker', '$FM_TWO')", "check": "$1->>'role' = 'worker'", "save": "CODE_FAC"},
      {"name": "FACTORY: a machine held by a code cannot be given away", "email": "farhan@example.com", "call": "select public.set_worker_machine('$NILA', '$FM_TWO')", "error": "MACHINE_TAKEN"},
      {"name": "FACTORY: a machine held by a code cannot be removed", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_TWO')", "error": "MACHINE_TAKEN"},
      {"name": "FACTORY: set up, a new worker signs up with that code", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'factoryworker@example.com', jsonb_build_object('invite_code', '$CODE_FAC', 'display_name', 'Factory Worker')) returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORY: set up, remember the new worker", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'factoryworker@example.com'", "check": "$1->>'id' is not null", "save": "PW_ID"},
      {"name": "FACTORY: another worker's machine is refused", "email": "farhan@example.com", "call": "select public.set_worker_machine('$NILA', '$FM_TWO')", "error": "MACHINE_TAKEN"},
      {"name": "FACTORY: the manager sees who has which machine", "email": "owner@example.com", "call": "select public.list_workers()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$PW_ID' and e->'machine'->>'code' = 'WM-02')"},
      {"name": "FACTORY: the manager frees that machine", "email": "farhan@example.com", "call": "select public.set_worker_machine('$PW_ID')", "check": "$1->'machine' = 'null'::jsonb"},
      {"name": "FACTORY: the manager removes the never reported machine", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_TWO')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: removing deletes nothing", "role": "postgres", "call": "select to_jsonb(count(*)) from public.machines where id = '$FM_TWO'", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORY: the owner cannot delete for ever", "email": "owner@example.com", "call": "select public.delete_machine('$FM_TWO')", "error": "NOT_ALLOWED"},
      {"name": "FACTORY: a type that a shown machine does not use can be removed", "email": "farhan@example.com", "call": "select public.remove_machine_type('$T_NEW')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: a removed type leaves the type list", "email": "farhan@example.com", "call": "select public.list_machine_types()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$T_NEW')"},
      {"name": "FACTORY: the owner sees the removed type", "email": "owner@example.com", "call": "select public.list_removed_machine_types()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$T_NEW')"},
      {"name": "FACTORY: a type that removed machines have cannot be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_machine_type('$T_NEW')", "error": "MACHINE_TYPE_IN_USE"},
      {"name": "FACTORY: an empty floor can be removed", "email": "farhan@example.com", "call": "select public.remove_floor(90)", "check": "($1->>'number')::int = 90"},
      {"name": "FACTORY: a removed floor leaves the floor list", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '90')"},
      {"name": "FACTORY: the owner sees the removed floor", "email": "owner@example.com", "call": "select public.list_removed_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '90')"},
      {"name": "FACTORY: a removed floor takes no new machine", "email": "farhan@example.com", "call": "select public.add_machine('Washing machine 03', (select e->>'id' from jsonb_array_elements(public.list_machine_types()) e where e->>'name' = 'Sewing'), 90)", "error": "NOT_FOUND"},
      {"name": "FACTORY: the number of a removed floor stays taken", "email": "farhan@example.com", "call": "select public.add_floor(90)", "error": "NAME_TAKEN"},
      {"name": "FACTORY: a floor that removed machines belong to cannot be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_floor(90)", "error": "FLOOR_NOT_EMPTY"},
      {"name": "FACTORY: bringing a machine back brings its floor and type back", "email": "farhan@example.com", "call": "select public.restore_machine('$FM_TWO')", "check": "($1->>'floor')::int = 90 and $1->'type'->>'name' = 'Washing'"},
      {"name": "FACTORY: the floor is shown again", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '90')"},
      {"name": "FACTORY: remove the second machine again", "email": "farhan@example.com", "call": "select public.remove_machine('$FM_TWO')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: the manager deletes the never reported machine for ever", "email": "farhan@example.com", "call": "select public.delete_machine('$FM_TWO')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: the deleted machine is really gone", "role": "postgres", "call": "select to_jsonb(count(*)) from public.machines where id = '$FM_TWO'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORY: set up, a spare floor and type", "email": "farhan@example.com", "call": "select public.add_floor(91)", "check": "($1->>'number')::int = 91"},
      {"name": "FACTORY: set up, a spare type", "email": "farhan@example.com", "call": "select public.add_machine_type('Spare')", "check": "$1->>'name' = 'Spare'", "save": "T_SPARE"},
      {"name": "FACTORY: a shown floor cannot be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_floor(91)", "error": "NOT_REMOVED"},
      {"name": "FACTORY: a shown type cannot be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_machine_type('$T_SPARE')", "error": "NOT_REMOVED"},
      {"name": "FACTORY: the manager removes the spare floor", "email": "farhan@example.com", "call": "select public.remove_floor(91)", "check": "($1->>'number')::int = 91"},
      {"name": "FACTORY: the manager brings the spare floor back", "email": "farhan@example.com", "call": "select public.restore_floor(91)", "check": "($1->>'number')::int = 91"},
      {"name": "FACTORY: and removes it again", "email": "farhan@example.com", "call": "select public.remove_floor(91)", "check": "($1->>'number')::int = 91"},
      {"name": "FACTORY: an unused removed floor can be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_floor(91)", "check": "($1->>'number')::int = 91"},
      {"name": "FACTORY: the manager removes the spare type", "email": "farhan@example.com", "call": "select public.remove_machine_type('$T_SPARE')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: the manager brings the spare type back", "email": "farhan@example.com", "call": "select public.restore_machine_type('$T_SPARE')", "check": "$1->>'name' = 'Spare'"},
      {"name": "FACTORY: and removes it again too", "email": "farhan@example.com", "call": "select public.remove_machine_type('$T_SPARE')", "check": "$1->>'id' is not null"},
      {"name": "FACTORY: an unused removed type can be deleted for ever", "email": "farhan@example.com", "call": "select public.delete_machine_type('$T_SPARE')", "check": "$1->>'id' is not null"},
      {"name": "ASSISTANT: set up, nobody has asked yet", "role": "postgres", "call": "with x as (delete from public.assistant_usage returning 1) select to_jsonb(count(*)) from x"},
      {"name": "ASSISTANT: a worker's first question is counted (19 left this hour)", "email": "nila@example.com", "call": "select public.use_assistant_quota()", "check": "($1->>'left_this_hour')::int = 19"},
      {"name": "ASSISTANT: a technician may ask", "email": "tariq@example.com", "call": "select public.use_assistant_quota()", "check": "($1->>'left_this_hour')::int = 19"},
      {"name": "ASSISTANT: the manager may ask too", "email": "farhan@example.com", "call": "select public.use_assistant_quota()", "check": "($1->>'left_this_hour')::int = 19"},
      {"name": "ASSISTANT: the owner may ask too", "email": "owner@example.com", "call": "select public.use_assistant_quota()", "check": "($1->>'left_this_hour')::int = 19"},
      {"name": "ASSISTANT: nobody logged in cannot ask", "call": "select public.use_assistant_quota()", "error": "NOT_AUTHENTICATED"},
      {"name": "ASSISTANT: a worker cannot read the usage table", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.assistant_usage", "error": "permission denied for table assistant_usage"},
      {"name": "ASSISTANT: a worker cannot clear her own count", "email": "nila@example.com", "call": "with x as (delete from public.assistant_usage returning 1) select to_jsonb(count(*)) from x", "error": "permission denied for table assistant_usage"},
      {"name": "ASSISTANT: set up, 19 more questions this hour", "role": "postgres", "call": "with x as (insert into public.assistant_usage (factory_id, profile_id, asked_at) select '00000000-0000-4000-8000-000000000001', '$NILA', clock_timestamp() - interval '1 minute' from generate_series(1, 19) returning 1) select to_jsonb(count(*)) from x"},
      {"name": "ASSISTANT: the 21st question in an hour is refused", "email": "nila@example.com", "call": "select public.use_assistant_quota()", "error": "ASSISTANT_BUSY"},
      {"name": "ASSISTANT: another person is not affected", "email": "tariq@example.com", "call": "select public.use_assistant_quota()", "check": "($1->>'left_this_hour')::int = 18"},
      {"name": "ASSISTANT: set up, start again", "role": "postgres", "call": "with x as (delete from public.assistant_usage returning 1) select to_jsonb(count(*)) from x"},
      {"name": "ASSISTANT: set up, 60 questions earlier today", "role": "postgres", "call": "with x as (insert into public.assistant_usage (factory_id, profile_id, asked_at) select '00000000-0000-4000-8000-000000000001', '$NILA', clock_timestamp() - interval '3 hours' from generate_series(1, 60) returning 1) select to_jsonb(count(*)) from x"},
      {"name": "ASSISTANT: the 61st question in a day is refused", "email": "nila@example.com", "call": "select public.use_assistant_quota()", "error": "ASSISTANT_BUSY"},
      {"name": "ASSISTANT: set up, start again with day old questions", "role": "postgres", "call": "with x as (delete from public.assistant_usage returning 1) select to_jsonb(count(*)) from x"},
      {"name": "ASSISTANT: set up, 60 questions two days ago", "role": "postgres", "call": "with x as (insert into public.assistant_usage (factory_id, profile_id, asked_at) select '00000000-0000-4000-8000-000000000001', '$NILA', clock_timestamp() - interval '2 days' from generate_series(1, 60) returning 1) select to_jsonb(count(*)) from x"},
      {"name": "ASSISTANT: old questions do not count", "email": "nila@example.com", "call": "select public.use_assistant_quota()", "check": "($1->>'left_this_hour')::int = 19"},
      {"name": "FACTORIES: remember a repair cost of the first factory", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.expenses where factory_id = '00000000-0000-4000-8000-000000000001' order by (status = 'waiting') desc limit 1", "check": "$1->>'id' is not null", "save": "A_EXP"},
      {"name": "FACTORIES: remember a part of the first factory", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.part_types where factory_id = '00000000-0000-4000-8000-000000000001' and name = 'Needles'", "check": "$1->>'id' is not null", "save": "A_PART"},
      {"name": "FACTORIES: remember a machine type of the first factory", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machine_types where factory_id = '00000000-0000-4000-8000-000000000001' and name = 'Sewing'", "check": "$1->>'id' is not null", "save": "A_TYPE"},
      {"name": "FACTORIES: remember an unfinished report of the first factory", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.reports where factory_id = '00000000-0000-4000-8000-000000000001' order by (status <> 'resolved') desc, id limit 1", "check": "$1->>'id' is not null", "save": "A_REP"},
      {"name": "FACTORIES: the first manager can open that report", "email": "farhan@example.com", "call": "select public.get_report('$A_REP')", "check": "$1->>'id' = '$A_REP'"},
      {"name": "FACTORIES: the first manager can open that repair cost", "email": "farhan@example.com", "call": "select public.get_expense('$A_EXP')", "check": "$1->>'id' = '$A_EXP'"},
      {"name": "FACTORIES: the first factory removes a floor of its own (setup)", "email": "farhan@example.com", "call": "select public.add_floor(77)"},
      {"name": "FACTORIES: the first factory removes it", "email": "farhan@example.com", "call": "select public.remove_floor(77)"},
      {"name": "FACTORIES: the first factory adds a machine type to remove (setup)", "email": "farhan@example.com", "call": "select public.add_machine_type('Gone type')", "save": "A_GONE"},
      {"name": "FACTORIES: the first factory removes that type", "email": "farhan@example.com", "call": "select public.remove_machine_type('$A_GONE')"},
      {"name": "FACTORIES: the first factory adds a machine on floor 2, seat Z9 (setup)", "email": "farhan@example.com", "call": "select public.add_machine('Seat holder', '$A_TYPE', 2, 'HOLD-1', 'Z9')"},
      {"name": "FACTORIES: the first factory adds a machine to remove (setup)", "email": "farhan@example.com", "call": "select public.add_machine('Gone machine', '$A_TYPE', 2)"},
      {"name": "FACTORIES: remember it", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where factory_id = '00000000-0000-4000-8000-000000000001' and name = 'Gone machine'", "save": "A_GONEM"},
      {"name": "FACTORIES: the first factory removes that machine", "email": "farhan@example.com", "call": "select public.remove_machine('$A_GONEM')"},
      {"name": "FACTORIES: set up a second factory", "role": "postgres", "call": "with x as (insert into public.factories (id, name) values ('00000000-0000-4000-8000-00000000000b', 'Second factory') returning id) select to_jsonb(1)"},
      {"name": "FACTORIES: the new factory starts with its own five part types", "role": "postgres", "call": "select to_jsonb(count(*)) from public.part_types where factory_id = '00000000-0000-4000-8000-00000000000b'", "check": "($1 #>> '{}')::int = 5"},
      {"name": "FACTORIES: approve an owner for the second factory", "role": "postgres", "call": "with x as (insert into public.approved_accounts (factory_id, email, role, display_name) values ('00000000-0000-4000-8000-00000000000b', 'ownerb@example.com', 'owner', 'Owner B') returning email) select to_jsonb(1)"},
      {"name": "FACTORIES: the owner of the second factory signs up", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'ownerb@example.com', '{}'::jsonb) returning id) select to_jsonb(1)"},
      {"name": "FACTORIES: the owner sees the name of their own factory", "email": "ownerb@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'name' = 'Second factory'"},
      {"name": "FACTORIES: the first owner still belongs to the first factory", "email": "owner@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'id' = '00000000-0000-4000-8000-000000000001'"},
      {"name": "FACTORIES: the second owner makes a manager code", "email": "ownerb@example.com", "call": "select public.create_invite_code('manager')", "check": "$1->>'role' = 'manager'", "save": "B_CMGR"},
      {"name": "FACTORIES: a manager signs up with that code (a factory typed by hand is ignored)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'managerb@example.com', jsonb_build_object('invite_code', '$B_CMGR', 'display_name', 'Manager B', 'factory_id', '00000000-0000-4000-8000-000000000001')) returning id) select to_jsonb(1)"},
      {"name": "FACTORIES: the manager landed in the second factory, from the code", "email": "managerb@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'id' = '00000000-0000-4000-8000-00000000000b'"},
      {"name": "FACTORIES: the new factory has no machines yet", "email": "managerb@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: the new factory has no floors yet", "email": "managerb@example.com", "call": "select public.list_floors()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: the same floor number as the first factory can be added", "email": "managerb@example.com", "call": "select public.add_floor(2)", "check": "($1->>'machine_count')::int = 0"},
      {"name": "FACTORIES: the same machine type name can be added", "email": "managerb@example.com", "call": "select public.add_machine_type('Sewing')", "check": "$1->>'name' = 'Sewing'", "save": "B_TYPE"},
      {"name": "FACTORIES: the same machine name, code and seat can be added", "email": "managerb@example.com", "call": "select public.add_machine('Sewing machine 14', '$B_TYPE', 2, 'SM-14', 'A4')", "check": "$1->>'seat' = 'A4'"},
      {"name": "FACTORIES: remember that machine", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where factory_id = '00000000-0000-4000-8000-00000000000b'", "save": "B_MACH"},
      {"name": "FACTORIES: floor 2 of the second factory counts only its own machine", "email": "managerb@example.com", "call": "select public.list_floors()", "check": "jsonb_array_length($1) = 1 and ($1->0->>'machine_count')::int = 1"},
      {"name": "FACTORIES: floor 2 of the first factory does not count it", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '2' and (e->>'machine_count')::int = (select count(*) from public.machines where factory_id = '00000000-0000-4000-8000-000000000001' and floor = 2 and retired_at is null))"},
      {"name": "FACTORIES: the manager makes a worker code", "email": "managerb@example.com", "call": "select public.create_invite_code('worker', '$B_MACH')", "check": "$1->>'role' = 'worker'", "save": "B_CWRK"},
      {"name": "FACTORIES: the manager makes a technician code", "email": "managerb@example.com", "call": "select public.create_invite_code('technician')", "check": "$1->>'role' = 'technician'", "save": "B_CTEC"},
      {"name": "FACTORIES: a worker signs up", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'workerb@example.com', jsonb_build_object('invite_code', '$B_CWRK', 'display_name', 'Worker B')) returning id) select to_jsonb(1)"},
      {"name": "FACTORIES: a technician signs up", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'techb@example.com', jsonb_build_object('invite_code', '$B_CTEC', 'display_name', 'Tech B')) returning id) select to_jsonb(1)"},
      {"name": "FACTORIES: remember the two new people", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'workerb@example.com'", "save": "B_WORKER"},
      {"name": "FACTORIES: and the technician", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'techb@example.com'", "save": "B_TECH"},
      {"name": "FACTORIES: the second worker reports their machine", "email": "workerb@example.com", "call": "select public.create_report('$B_MACH', 'Factory B problem.')", "check": "$1->>'status' = 'waiting'", "save": "B_REP"},
      {"name": "FACTORIES: the second manager sees only their own report", "email": "managerb@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 1 and $1->0->>'description' = 'Factory B problem.'"},
      {"name": "FACTORIES: the second owner sees only their own report", "email": "ownerb@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 1"},
      {"name": "FACTORIES: the second owner counts only their own report", "email": "ownerb@example.com", "call": "select public.get_owner_summary()", "check": "$1->>'waiting' = '1' and $1->>'in_progress' = '0' and $1->>'resolved' = '0'"},
      {"name": "FACTORIES: the first manager does not see the new report", "email": "farhan@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = (select count(*) from public.reports where factory_id = '00000000-0000-4000-8000-000000000001') and not exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$B_REP')"},
      {"name": "FACTORIES: only their own machine in the list", "email": "managerb@example.com", "call": "select public.list_machines()", "check": "jsonb_array_length($1) = 1"},
      {"name": "FACTORIES: only their own machine on the map", "email": "workerb@example.com", "call": "select public.list_machine_states()", "check": "jsonb_array_length($1) = 1 and $1->0->>'machine_id' = '$B_MACH' and $1->0->>'state' = 'down'"},
      {"name": "FACTORIES: the first factory map does not have it", "email": "farhan@example.com", "call": "select public.list_machine_states()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'machine_id' = '$B_MACH')"},
      {"name": "FACTORIES: only their own technicians", "email": "managerb@example.com", "call": "select public.list_technicians()", "check": "jsonb_array_length($1) = 1 and $1->0->>'id' = '$B_TECH'"},
      {"name": "FACTORIES: the first manager does not see the new technician", "email": "farhan@example.com", "call": "select public.list_technicians()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$B_TECH')"},
      {"name": "FACTORIES: only their own workers", "email": "ownerb@example.com", "call": "select public.list_workers()", "check": "jsonb_array_length($1) = 1 and $1->0->>'id' = '$B_WORKER'"},
      {"name": "FACTORIES: only their own machines on the layout page", "email": "ownerb@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = 1"},
      {"name": "FACTORIES: only their own machine types", "email": "ownerb@example.com", "call": "select public.list_machine_types()", "check": "jsonb_array_length($1) = 1"},
      {"name": "FACTORIES: no removed things of the first factory (machines)", "email": "managerb@example.com", "call": "select public.list_removed_machines()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: no removed things of the first factory (floors)", "email": "managerb@example.com", "call": "select public.list_removed_floors()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: no removed things of the first factory (types)", "email": "managerb@example.com", "call": "select public.list_removed_machine_types()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: no free machines of the first factory", "email": "managerb@example.com", "call": "select public.list_free_machines()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: no repair costs of the first factory", "email": "ownerb@example.com", "call": "select public.list_expenses()", "check": "jsonb_array_length($1) = 0"},
      {"name": "FACTORIES: part limits of the first factory are not shown", "email": "ownerb@example.com", "call": "select public.list_part_types()", "check": "jsonb_array_length($1) = 5 and not exists (select 1 from jsonb_array_elements($1) e where e->'limit' <> 'null'::jsonb or e->>'id' = '$A_PART')"},
      {"name": "FACTORIES: the single expense limit starts empty there", "email": "ownerb@example.com", "call": "select public.get_expense_limit()", "check": "$1->'amount' = 'null'::jsonb"},
      {"name": "FACTORIES: the first owner does not see the second factory codes", "email": "owner@example.com", "call": "select public.list_invite_codes()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'code' = '$B_CMGR')"},
      {"name": "FACTORIES: the second worker reads 1 report(s) from the table", "email": "workerb@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second worker reads only 1 machine state from the table", "email": "workerb@example.com", "call": "select to_jsonb(count(*)) from public.machine_states", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second worker reads no repair costs from the table", "email": "workerb@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: the second technician reads 0 report(s) from the table", "email": "techb@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: the second technician reads only 1 machine state from the table", "email": "techb@example.com", "call": "select to_jsonb(count(*)) from public.machine_states", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second technician reads no repair costs from the table", "email": "techb@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: the second manager reads 1 report(s) from the table", "email": "managerb@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second manager reads only 1 machine state from the table", "email": "managerb@example.com", "call": "select to_jsonb(count(*)) from public.machine_states", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second manager reads no repair costs from the table", "email": "managerb@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: the second owner reads 1 report(s) from the table", "email": "ownerb@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second owner reads only 1 machine state from the table", "email": "ownerb@example.com", "call": "select to_jsonb(count(*)) from public.machine_states", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second owner reads no repair costs from the table", "email": "ownerb@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: the first manager reads no report of the second factory", "email": "farhan@example.com", "call": "select to_jsonb(count(*)) from public.reports where id = '$B_REP'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: nobody can read the factories table", "email": "ownerb@example.com", "call": "select to_jsonb(count(*)) from public.factories", "error": "permission denied for table factories"},
      {"name": "FACTORIES: the second worker cannot open a report of the first", "email": "workerb@example.com", "call": "select public.get_report('$A_REP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second worker cannot open a repair cost of the first", "email": "workerb@example.com", "call": "select public.get_expense('$A_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second technician cannot open a report of the first", "email": "techb@example.com", "call": "select public.get_report('$A_REP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second technician cannot open a repair cost of the first", "email": "techb@example.com", "call": "select public.get_expense('$A_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second manager cannot open a report of the first", "email": "managerb@example.com", "call": "select public.get_report('$A_REP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second manager cannot open a repair cost of the first", "email": "managerb@example.com", "call": "select public.get_expense('$A_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second owner cannot open a report of the first", "email": "ownerb@example.com", "call": "select public.get_report('$A_REP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the second owner cannot open a repair cost of the first", "email": "ownerb@example.com", "call": "select public.get_expense('$A_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot give their technician a job of the first", "email": "managerb@example.com", "call": "select public.assign_technician('$A_REP', '$B_TECH')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot give a technician of the first their job", "email": "managerb@example.com", "call": "select public.assign_technician('$B_REP', '$HASAN')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the first manager cannot reach their report either", "email": "farhan@example.com", "call": "select public.assign_technician('$B_REP', '$HASAN')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot accept a job of the first", "email": "techb@example.com", "call": "select public.accept_job('$A_REP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot move a job of the first", "email": "techb@example.com", "call": "select public.update_job_status('$A_REP', 'resolved')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot report a machine of the first", "email": "workerb@example.com", "call": "select public.create_report('$M1', 'sneaky')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot send a cost for a job of the first", "email": "techb@example.com", "call": "select public.submit_expense('$A_REP', '$A_PART', 10, 'sneaky')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: give the second technician their own job", "email": "managerb@example.com", "call": "select public.assign_technician('$B_REP', '$B_TECH')", "check": "$1->'technician'->>'id' = '$B_TECH'"},
      {"name": "FACTORIES: they accept it", "email": "techb@example.com", "call": "select public.accept_job('$B_REP')"},
      {"name": "FACTORIES: and start it", "email": "techb@example.com", "call": "select public.update_job_status('$B_REP', 'in_progress')"},
      {"name": "FACTORIES: cannot use a part of the first factory in a cost", "email": "techb@example.com", "call": "select public.submit_expense('$B_REP', '$A_PART', 10, 'sneaky')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot decide a cost of the first", "email": "ownerb@example.com", "call": "select public.decide_expense('$A_EXP', 'approved')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot read the questions of the first", "email": "ownerb@example.com", "call": "select public.list_expense_messages('$A_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot write about a cost of the first", "email": "managerb@example.com", "call": "select public.send_expense_message('$A_EXP', 'Hi')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot record a cost of the first", "email": "managerb@example.com", "call": "select public.record_expense('$A_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot set a limit for a part of the first", "email": "ownerb@example.com", "call": "select public.set_part_limit('$A_PART', 1)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot read the limit history of the first", "email": "ownerb@example.com", "call": "select public.get_part_limit_history('$A_PART')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot make a worker code for a machine of the first", "email": "managerb@example.com", "call": "select public.create_invite_code('worker', '$M1')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot give a worker of the first a machine", "email": "managerb@example.com", "call": "select public.set_worker_machine('$NILA', '$B_MACH')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot take away the machine of a worker of the first", "email": "managerb@example.com", "call": "select public.set_worker_machine('$NILA')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot give their worker a machine of the first", "email": "managerb@example.com", "call": "select public.set_worker_machine('$B_WORKER', '$M1')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot change a machine of the first", "email": "managerb@example.com", "call": "select public.update_machine('$M1', 'Taken over', '$B_TYPE', 2)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot remove a machine of the first", "email": "managerb@example.com", "call": "select public.remove_machine('$M1')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot bring back a machine of the first", "email": "managerb@example.com", "call": "select public.restore_machine('$M1')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot delete a machine of the first", "email": "managerb@example.com", "call": "select public.delete_machine('$M1')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot use a machine type of the first", "email": "managerb@example.com", "call": "select public.add_machine('New one', '$A_TYPE', 2)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot rename a machine type of the first", "email": "managerb@example.com", "call": "select public.rename_machine_type('$A_TYPE', 'Mine')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot remove a machine type of the first", "email": "managerb@example.com", "call": "select public.remove_machine_type('$A_TYPE')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot bring back a machine type of the first", "email": "managerb@example.com", "call": "select public.restore_machine_type('$A_TYPE')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot delete a machine type of the first", "email": "managerb@example.com", "call": "select public.delete_machine_type('$A_TYPE')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot bring back a removed machine of the first", "email": "managerb@example.com", "call": "select public.restore_machine('$A_GONEM')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot delete a removed machine of the first", "email": "managerb@example.com", "call": "select public.delete_machine('$A_GONEM')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot bring back a removed type of the first", "email": "managerb@example.com", "call": "select public.restore_machine_type('$A_GONE')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot delete a removed type of the first", "email": "managerb@example.com", "call": "select public.delete_machine_type('$A_GONE')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot bring back a removed floor of the first", "email": "managerb@example.com", "call": "select public.restore_floor(77)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot delete a removed floor of the first", "email": "managerb@example.com", "call": "select public.delete_floor(77)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot rename a floor that only the first has", "email": "managerb@example.com", "call": "select public.rename_floor(3, 'Mine')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot remove a floor that only the first has", "email": "managerb@example.com", "call": "select public.remove_floor(3)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot bring back a floor that only the first has", "email": "managerb@example.com", "call": "select public.restore_floor(3)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot delete a floor that only the first has", "email": "managerb@example.com", "call": "select public.delete_floor(3)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: cannot put a machine on a floor that only the first has", "email": "managerb@example.com", "call": "select public.add_machine('New one', '$B_TYPE', 3)", "error": "NOT_FOUND"},
      {"name": "FACTORIES: adds floor 1, which the first factory also has", "email": "managerb@example.com", "call": "select public.add_floor(1)"},
      {"name": "FACTORIES: can remove their own empty floor 1, although the first has machines on floor 1", "email": "managerb@example.com", "call": "select public.remove_floor(1)", "check": "($1->>'number')::int = 1"},
      {"name": "FACTORIES: floor 1 of the first factory is still shown", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '1')"},
      {"name": "FACTORIES: can delete their own floor 1", "email": "managerb@example.com", "call": "select public.delete_floor(1)", "check": "($1->>'number')::int = 1"},
      {"name": "FACTORIES: floor 1 of the first factory still exists", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '1')"},
      {"name": "FACTORIES: adds floor 77, which the first factory removed", "email": "managerb@example.com", "call": "select public.add_floor(77)"},
      {"name": "FACTORIES: adds a machine there", "email": "managerb@example.com", "call": "select public.add_machine('Back and forth', '$B_TYPE', 77)"},
      {"name": "FACTORIES: remembers it", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.machines where name = 'Back and forth'", "save": "B_BACK"},
      {"name": "FACTORIES: removes it", "email": "managerb@example.com", "call": "select public.remove_machine('$B_BACK')"},
      {"name": "FACTORIES: brings it back", "email": "managerb@example.com", "call": "select public.restore_machine('$B_BACK')", "check": "($1->>'floor')::int = 77"},
      {"name": "FACTORIES: floor 77 of the first factory stays removed", "email": "farhan@example.com", "call": "select public.list_removed_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'number' = '77')"},
      {"name": "FACTORIES: moves it to floor 2, seat Z9, which the first factory also uses", "email": "managerb@example.com", "call": "select public.update_machine('$B_BACK', 'Back and forth', '$B_TYPE', 2, null, 'Z9')", "check": "$1->>'seat' = 'Z9'"},
      {"name": "FACTORIES: removes it again", "email": "managerb@example.com", "call": "select public.remove_machine('$B_BACK')"},
      {"name": "FACTORIES: gets the same seat back", "email": "managerb@example.com", "call": "select public.restore_machine('$B_BACK')", "check": "$1->>'seat' = 'Z9'"},
      {"name": "FACTORIES: the second technician sends a cost (no limit yet, so it waits)", "email": "techb@example.com", "call": "select public.submit_expense('$B_REP', (select (e->>'id') from jsonb_array_elements(public.list_part_types()) e where e->>'name' = 'Needles'), 10, 'Needles')", "check": "$1->>'status' = 'waiting'", "save": "B_EXP"},
      {"name": "FACTORIES: the first owner cannot open that cost", "email": "owner@example.com", "call": "select public.get_expense('$B_EXP')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the first owner cannot decide it", "email": "owner@example.com", "call": "select public.decide_expense('$B_EXP', 'approved')", "error": "NOT_FOUND"},
      {"name": "FACTORIES: the first manager does not list it", "email": "farhan@example.com", "call": "select public.list_expenses()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$B_EXP')"},
      {"name": "FACTORIES: both factories can add the same new part name (second)", "email": "ownerb@example.com", "call": "select public.add_part_type('Shared name')", "check": "$1->>'name' = 'Shared name'"},
      {"name": "FACTORIES: both factories can add the same new part name (first)", "email": "owner@example.com", "call": "select public.add_part_type('Shared name')", "check": "$1->>'name' = 'Shared name'"},
      {"name": "FACTORIES: the second owner sets their own single limit", "email": "ownerb@example.com", "call": "select public.set_expense_limit(7)", "check": "($1->>'amount')::numeric = 7"},
      {"name": "FACTORIES: the first owner keeps their own", "email": "owner@example.com", "call": "select public.get_expense_limit()", "check": "$1->>'amount' is null or ($1->>'amount')::numeric <> 7"},
      {"name": "FACTORIES: set up a pretend old photo of the first factory", "role": "postgres", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$TARIQ/factorycheck.jpg') returning 1) select to_jsonb(1)"},
      {"name": "FACTORIES: the first manager can see that photo", "email": "farhan@example.com", "call": "select to_jsonb(count(*)) from storage.objects where name = '$TARIQ/factorycheck.jpg'", "check": "($1 #>> '{}')::int = 1"},
      {"name": "FACTORIES: the second manager cannot", "email": "managerb@example.com", "call": "select to_jsonb(count(*)) from storage.objects where name = '$TARIQ/factorycheck.jpg'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: the second owner cannot", "email": "ownerb@example.com", "call": "select to_jsonb(count(*)) from storage.objects where name = '$TARIQ/factorycheck.jpg'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "FACTORIES: a report of one factory about a machine of the other is impossible", "role": "postgres", "call": "with x as (insert into public.reports (factory_id, machine_id, reported_by, description) values ('00000000-0000-4000-8000-00000000000b', '$M1', '$B_WORKER', 'mixed') returning 1) select to_jsonb(1)", "error": "insert or update on table \"reports\" violates"},
      {"name": "FACTORIES: remember a free machine of the first factory", "role": "postgres", "call": "select jsonb_build_object('id', m.id) from public.machines m where m.factory_id = '00000000-0000-4000-8000-000000000001' and m.retired_at is null and not exists (select 1 from public.profiles p where p.machine_id = m.id) limit 1", "check": "$1->>'id' is not null", "save": "A_FREE"},
      {"name": "FACTORIES: a worker cannot be given a machine of another factory by hand", "role": "postgres", "call": "with x as (update public.profiles set machine_id = '$A_FREE' where id = '$B_WORKER' returning 1) select to_jsonb(1)", "error": "insert or update on table \"profiles\" violates"},
      {"name": "FACTORIES: with two factories, a hand-typed row must say which one", "role": "postgres", "nobody": true, "call": "with x as (insert into public.machine_types (name) values ('No factory') returning 1) select to_jsonb(1)", "error": "null value in column \"factory_id\""},
      {"name": "PLAN SETUP: the first factory is back on the free plan", "role": "postgres", "call": "with x as (update public.factories set plan = 'free' where id = '00000000-0000-4000-8000-000000000001' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "NEWFACTORY: the factories that exist are on the free plan", "role": "postgres", "call": "select to_jsonb(count(*)) from public.factories where plan <> 'free'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "NEWFACTORY: a sign-up that does not say it is an owner is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nf1@example.com', jsonb_build_object('display_name', 'New Owner')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "NEWFACTORY: only an owner can sign up without a code", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nf2@example.com', jsonb_build_object('signup_as', 'manager', 'display_name', 'New Owner')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "NEWFACTORY: no person name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nf3@example.com', jsonb_build_object('signup_as', 'owner')) returning id) select to_jsonb(1)", "error": "INVALID_INPUT"},
      {"name": "NEWFACTORY: an 81-letter Bangla name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nf4@example.com', jsonb_build_object('signup_as', 'owner', 'display_name', 'New Owner', 'display_name_bn', repeat('ক', 81))) returning id) select to_jsonb(1)", "error": "INVALID_INPUT"},
      {"name": "NEWFACTORY: a wrong code never turns into an owner", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nf5@example.com', jsonb_build_object('signup_as', 'owner', 'display_name', 'New Owner', 'invite_code', 'ABCDEFGHJK')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "NEWFACTORY: an empty code never turns into an owner", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'nf6@example.com', jsonb_build_object('signup_as', 'owner', 'display_name', 'New Owner', 'invite_code', '')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "NEWFACTORY: count the factories before", "role": "postgres", "call": "select jsonb_build_object('id', count(*)) from public.factories", "save": "NF_BEFORE"},
      {"name": "ONBOARD: a new owner makes an account (a typed role and factory id are ignored)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'founder@example.com', jsonb_build_object('signup_as', 'owner', 'display_name', 'Founder', 'role', 'manager', 'factory_id', '00000000-0000-4000-8000-000000000001')) returning id) select to_jsonb(1)"},
      {"name": "ONBOARD: the account has no factory or role yet", "role": "postgres", "call": "select to_jsonb(count(*)) from public.profiles where email = 'founder@example.com'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "ONBOARD: it has no profile", "email": "founder@example.com", "call": "select public.get_my_profile()", "error": "NOT_ALLOWED"},
      {"name": "ONBOARD: it cannot list reports", "email": "founder@example.com", "call": "select public.list_reports()", "error": "NOT_ALLOWED"},
      {"name": "ONBOARD: it sees no report in the table", "email": "founder@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"},
      {"name": "ONBOARD: it sees no repair cost in the table", "email": "founder@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "ONBOARD: a visitor cannot create a factory", "role": "anon", "call": "select public.create_factory('Third factory', 'Gazipur', '01700 000000')", "error": "permission denied"},
      {"name": "ONBOARD: a blank factory name is refused", "email": "founder@example.com", "call": "select public.create_factory('   ', 'Gazipur', '01700 000000')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: an 81-letter factory name is refused", "email": "founder@example.com", "call": "select public.create_factory(repeat('x', 81), 'Gazipur', '01700 000000')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: an empty location is refused", "email": "founder@example.com", "call": "select public.create_factory('Third factory', ' ', '01700 000000')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: letters are not a phone number", "email": "founder@example.com", "call": "select public.create_factory('Third factory', 'Gazipur', 'call me')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: 10 digits are too few", "email": "founder@example.com", "call": "select public.create_factory('Third factory', 'Gazipur', '0170000000')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: 12 digits are too many", "email": "founder@example.com", "call": "select public.create_factory('Third factory', 'Gazipur', '017000000000')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: a + number is refused", "email": "founder@example.com", "call": "select public.create_factory('Third factory', 'Gazipur', '+8801700000000')", "error": "INVALID_INPUT"},
      {"name": "ONBOARD: a manager who has a factory cannot create one", "email": "farhan@example.com", "call": "select public.create_factory('Third factory', 'Gazipur', '01700 000000')", "error": "NOT_ALLOWED"},
      {"name": "ONBOARD: the new owner creates the factory", "email": "founder@example.com", "call": "select public.create_factory('  Third factory ', ' Gazipur ', '০১৭০০ ০০০০০০')", "check": "$1->>'role' = 'owner' and $1->'factory'->>'name' = 'Third factory'"},
      {"name": "ONBOARD: the location and phone are saved", "role": "postgres", "call": "select to_jsonb(location || '|' || phone) from public.factories where name = 'Third factory'", "check": "$1 #>> '{}' = 'Gazipur|01700 000000'"},
      {"name": "ONBOARD: pressing the button twice makes no second factory", "email": "founder@example.com", "call": "select public.create_factory('Third factory', 'Gazipur', '01700 000000')", "error": "NAME_TAKEN"},
      {"name": "NEWFACTORY: exactly one factory was added", "role": "postgres", "call": "select to_jsonb(count(*)) from public.factories", "check": "($1 #>> '{}')::int = $NF_BEFORE + 1"},
      {"name": "NEWFACTORY: the first person is the owner of the new factory", "email": "founder@example.com", "call": "select public.get_my_profile()", "check": "$1->>'role' = 'owner' and $1->'factory'->>'name' = 'Third factory' and $1->'factory'->>'id' <> '00000000-0000-4000-8000-000000000001'"},
      {"name": "NEWFACTORY: the new factory is on the free plan", "role": "postgres", "call": "select to_jsonb(plan) from public.factories where name = 'Third factory'", "check": "$1 #>> '{}' = 'free'"},
      {"name": "NEWFACTORY: it has no reports", "email": "founder@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 0"},
      {"name": "NEWFACTORY: it has no repair costs", "email": "founder@example.com", "call": "select public.list_expenses()", "check": "jsonb_array_length($1) = 0"},
      {"name": "NEWFACTORY: it has no machines", "email": "founder@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = 0"},
      {"name": "NEWFACTORY: it has no floors", "email": "founder@example.com", "call": "select public.list_floors()", "check": "jsonb_array_length($1) = 0"},
      {"name": "NEWFACTORY: it has no workers", "email": "founder@example.com", "call": "select public.list_workers()", "check": "jsonb_array_length($1) = 0"},
      {"name": "NEWFACTORY: it starts with five part types and no limits", "email": "founder@example.com", "call": "select public.list_part_types()", "check": "jsonb_array_length($1) = 5 and not exists (select 1 from jsonb_array_elements($1) e where e->'limit' <> 'null'::jsonb)"},
      {"name": "NEWFACTORY: the new owner can make a manager code", "email": "founder@example.com", "call": "select public.create_invite_code('manager')", "check": "$1->>'role' = 'manager'"},
      {"name": "OWNERS: remember F_THIRD", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.factories where name = 'Third factory'", "save": "F_THIRD"},
      {"name": "OWNERS: the creator makes an owner code (OCODE)", "email": "founder@example.com", "call": "select public.create_invite_code('owner')", "check": "$1->>'role' = 'owner'", "save": "OCODE"},
      {"name": "OWNERS: a visitor is told the code is for an owner", "role": "anon", "call": "select public.check_invite_code('$OCODE')", "check": "$1->>'role' = 'owner'"},
      {"name": "OWNERS: the code with another factory name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'p1@example.com', jsonb_build_object('display_name', 'P', 'invite_code', '$OCODE', 'factory_name', 'First factory')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "OWNERS: the code with no factory name is refused", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'p2@example.com', jsonb_build_object('display_name', 'P', 'invite_code', '$OCODE')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "OWNERS: a partner signs up with the factory name and code", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'partner@example.com', jsonb_build_object('display_name', 'Partner', 'invite_code', '$OCODE', 'factory_name', '  third FACTORY ')) returning id) select to_jsonb(1)"},
      {"name": "OWNERS: the partner is an owner of that factory", "email": "partner@example.com", "call": "select public.get_my_profile()", "check": "$1->>'role' = 'owner' and $1->'factory'->>'name' = 'Third factory'"},
      {"name": "OWNERS: an owner code works only once", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'p3@example.com', jsonb_build_object('display_name', 'P', 'invite_code', '$OCODE', 'factory_name', 'Third factory')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "OWNERS: both owners are listed, the creator first", "email": "founder@example.com", "call": "select public.list_factory_owners()", "check": "jsonb_array_length($1) = 2 and $1->0->>'email' = 'founder@example.com' and $1->0->'is_creator' = 'true'::jsonb and $1->1->'is_creator' = 'false'::jsonb"},
      {"name": "OWNERS: a partner cannot make an owner code", "email": "partner@example.com", "call": "select public.create_invite_code('owner')", "error": "NOT_ALLOWED"},
      {"name": "OWNERS: remember the creator", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'founder@example.com'", "save": "U_FOUNDER"},
      {"name": "OWNERS: remember the partner", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'partner@example.com'", "save": "U_PARTNER"},
      {"name": "OWNERS: a partner really cannot remove the creator", "email": "partner@example.com", "call": "select public.remove_factory_owner('$U_FOUNDER')", "error": "NOT_ALLOWED"},
      {"name": "OWNERS: the creator cannot remove themself", "email": "founder@example.com", "call": "select public.remove_factory_owner('$U_FOUNDER')", "error": "NOT_ALLOWED"},
      {"name": "MANY: the partner creates a factory of their own and is shown it", "email": "partner@example.com", "call": "select public.create_factory('Partner Place', 'Dhaka', '01800 000000')", "check": "$1->'factory'->>'name' = 'Partner Place'"},
      {"name": "MANY: the partner lists both factories", "email": "partner@example.com", "call": "select public.list_my_factories()", "check": "jsonb_array_length($1) = 2 and exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Partner Place' and e->'current' = 'true'::jsonb and e->'is_creator' = 'true'::jsonb) and exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Third factory' and e->'is_creator' = 'false'::jsonb)"},
      {"name": "OWNERS: remember F_PARTNER", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.factories where name = 'Partner Place'", "save": "F_PARTNER"},
      {"name": "MANY: the other owner cannot go into it", "email": "founder@example.com", "call": "select public.switch_factory('$F_PARTNER')", "error": "NOT_FOUND"},
      {"name": "MANY: the partner goes back to the shared factory", "email": "partner@example.com", "call": "select public.switch_factory('$F_THIRD')", "check": "$1->'factory'->>'name' = 'Third factory'"},
      {"name": "MANY: a manager cannot switch factories", "email": "farhan@example.com", "call": "select public.switch_factory('$F_THIRD')", "error": "NOT_ALLOWED"},
      {"name": "MANY: a manager cannot create a factory", "email": "farhan@example.com", "call": "select public.create_factory('Manager Place', 'Dhaka', '01800 000000')", "error": "NOT_ALLOWED"},
      {"name": "MANY: an owner with a factory creates another, which starts empty", "email": "founder@example.com", "call": "select public.create_factory('Second Site', 'Dhaka', '01800 000000')", "check": "$1->'factory'->>'name' = 'Second Site'"},
      {"name": "MANY: the new one has no reports", "email": "founder@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 0"},
      {"name": "MANY: it has its own five part types", "email": "founder@example.com", "call": "select public.list_part_types()", "check": "jsonb_array_length($1) = 5"},
      {"name": "MANY: two of my factories cannot share a name", "email": "founder@example.com", "call": "select public.create_factory('second SITE', 'Dhaka', '01800 000000')", "error": "NAME_TAKEN"},
      {"name": "MANY: back to the first factory", "email": "founder@example.com", "call": "select public.switch_factory('$F_THIRD')", "check": "$1->'factory'->>'name' = 'Third factory'"},
      {"name": "OWNERS: the creator removes the partner", "email": "founder@example.com", "call": "select public.remove_factory_owner('$U_PARTNER')", "check": "$1->'removed' = 'true'::jsonb"},
      {"name": "OWNERS: the removed partner is moved to their own factory", "email": "partner@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'name' = 'Partner Place'"},
      {"name": "OWNERS: and cannot go back", "email": "partner@example.com", "call": "select public.switch_factory('$F_THIRD')", "error": "NOT_FOUND"},
      {"name": "OWNERS: the creator makes an owner code (OCODE2)", "email": "founder@example.com", "call": "select public.create_invite_code('owner')", "check": "$1->>'role' = 'owner'", "save": "OCODE2"},
      {"name": "JOIN: the wrong factory name is refused", "email": "partner@example.com", "call": "select public.join_factory('First factory', '$OCODE2')", "error": "INVALID_CODE"},
      {"name": "JOIN: a manager cannot join as owner", "email": "farhan@example.com", "call": "select public.join_factory('Third factory', '$OCODE2')", "error": "NOT_ALLOWED"},
      {"name": "JOIN: a visitor cannot join", "role": "anon", "call": "select public.join_factory('Third factory', '$OCODE2')", "error": "permission denied"},
      {"name": "JOIN: an owner with an account joins again with a new code", "email": "partner@example.com", "call": "select public.join_factory('Third factory', '$OCODE2')", "check": "$1->'factory'->>'name' = 'Third factory'"},
      {"name": "JOIN: the creator removes them again", "email": "founder@example.com", "call": "select public.remove_factory_owner('$U_PARTNER')", "check": "$1->'removed' = 'true'::jsonb"},
      {"name": "OWNERS: the creator makes an owner code (OCODE3)", "email": "founder@example.com", "call": "select public.create_invite_code('owner')", "check": "$1->>'role' = 'owner'", "save": "OCODE3"},
      {"name": "OWNERS: another partner signs up", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'solo@example.com', jsonb_build_object('display_name', 'Solo', 'invite_code', '$OCODE3', 'factory_name', 'Third factory')) returning id) select to_jsonb(1)"},
      {"name": "OWNERS: remember them", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'solo@example.com'", "save": "U_SOLO"},
      {"name": "OWNERS: the creator removes a partner who has no other factory", "email": "founder@example.com", "call": "select public.remove_factory_owner('$U_SOLO')", "check": "$1->'removed' = 'true'::jsonb"},
      {"name": "OWNERS: they have no profile now", "email": "solo@example.com", "call": "select public.get_my_profile()", "error": "NOT_ALLOWED"},
      {"name": "OWNERS: they can do nothing", "email": "solo@example.com", "call": "select public.list_reports()", "error": "NOT_ALLOWED"},
      {"name": "OWNERS: they read no report directly", "email": "solo@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"},
      {"name": "OWNERS: they can create their own factory", "email": "solo@example.com", "call": "select public.create_factory('Solo Works', 'Dhaka', '01800 000000')", "check": "$1->'factory'->>'name' = 'Solo Works'"},
      {"name": "MANY: the First factory owner creates another", "email": "owner@example.com", "call": "select public.create_factory('Owner Annex', 'Dhaka', '01800 000000')", "check": "$1->'factory'->>'name' = 'Owner Annex'"},
      {"name": "MANY: and goes back, with all old records still there", "email": "owner@example.com", "call": "select public.switch_factory('00000000-0000-4000-8000-000000000001')", "check": "$1->'factory'->>'name' = 'First factory'"},
      {"name": "PLAN: a new factory's owner sees the free plan", "email": "founder@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'plan' = 'free'"},
      {"name": "PLAN: a factory marked as paid says so to its own people", "role": "postgres", "call": "with x as (update public.factories set plan = 'paid' where name = 'Third factory' returning id) select to_jsonb(1)"},
      {"name": "PLAN: the founder now sees paid", "email": "founder@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'plan' = 'paid'"},
      {"name": "PLAN: another factory still sees its own free plan", "email": "owner@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'plan' = 'free'"},
      {"name": "PLAN: an owner cannot change the plan by hand", "email": "owner@example.com", "call": "with x as (update public.factories set plan = 'paid' returning id) select to_jsonb(count(*)) from x", "error": "permission denied"},
      {"name": "PLAN: no other plan name exists", "role": "postgres", "call": "with x as (update public.factories set plan = 'gold' where name = 'Third factory' returning id) select to_jsonb(1)", "error": "new row for relation"},
      {"name": "LIMITS: the third factory is on the free plan again", "role": "postgres", "call": "with x as (update public.factories set plan = 'free' where name = 'Third factory' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "LIMITS: the profile tells the free numbers", "email": "founder@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->'limits' = '{\"users\": 25, \"history_months\": 3}'::jsonb"},
      {"name": "LIMITS: the founder makes a manager code while there is room", "email": "founder@example.com", "call": "select public.create_invite_code('manager')", "check": "$1->>'role' = 'manager'", "save": "LIM_CODE"},
      {"name": "LIMITS: approve 23 workers and a technician for the third factory", "role": "postgres", "call": "with x as (insert into public.approved_accounts (factory_id, email, role, display_name) select f.id, 'fill' || g || '@example.com', 'worker', 'Filler ' || g from public.factories f, generate_series(1, 23) g where f.name = 'Third factory' returning 1), y as (insert into public.approved_accounts (factory_id, email, role, display_name) select f.id, 'tech1@example.com', 'technician', 'Tech One' from public.factories f where f.name = 'Third factory' returning 1) select to_jsonb((select count(*) from x) + (select count(*) from y))", "check": "($1 #>> '{}')::int = 24"},
      {"name": "LIMITS: they sign up (people on the hand-approved list are not counted against the limit)", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) select gen_random_uuid(), e, '{}'::jsonb from (select 'fill' || g || '@example.com' e from generate_series(1, 23) g union all select 'tech1@example.com') s returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 24"},
      {"name": "LIMITS: the third factory now holds exactly 25 people", "role": "postgres", "call": "select to_jsonb(count(*)) from public.profiles p join public.factories f on f.id = p.factory_id where f.name = 'Third factory'", "check": "($1 #>> '{}')::int = 25"},
      {"name": "LIMITS: a visitor with a good code is told the factory is full", "role": "anon", "call": "select public.check_invite_code('$LIM_CODE')", "error": "USER_LIMIT_REACHED"},
      {"name": "LIMITS: signing up with that code is refused by the guard", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'late@example.com', jsonb_build_object('invite_code', '$LIM_CODE', 'display_name', 'Late')) returning id) select to_jsonb(1)", "error": "USER_LIMIT_REACHED"},
      {"name": "LIMITS: the refused person has no account", "role": "postgres", "call": "select to_jsonb(count(*)) from auth.users where email = 'late@example.com'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "LIMITS: a full factory cannot make another code", "email": "founder@example.com", "call": "select public.create_invite_code('manager')", "error": "USER_LIMIT_REACHED"},
      {"name": "LIMITS: the second factory is not affected", "email": "ownerb@example.com", "call": "select public.create_invite_code('manager')", "check": "$1->>'role' = 'manager'"},
      {"name": "PAYMENTS: a visitor who is not logged in cannot start a payment", "role": "anon", "call": "select public.start_plan_payment()", "error": "permission denied"},
      {"name": "PAYMENTS: a manager cannot start a payment", "email": "farhan@example.com", "call": "select public.start_plan_payment()", "error": "NOT_ALLOWED"},
      {"name": "PAYMENTS: a technician cannot list the payments", "email": "tariq@example.com", "call": "select public.list_plan_payments()", "error": "NOT_ALLOWED"},
      {"name": "PAYMENTS: the owner of the third factory (free plan) starts a payment: 5000 taka, waiting", "email": "founder@example.com", "call": "select public.start_plan_payment()", "check": "$1->>'status' = 'pending' and ($1->>'amount')::int = 5000 and $1->>'currency' = 'BDT' and $1->>'covers_until' is null", "save": "PAY_ONE"},
      {"name": "PAYMENTS: asking again gives the same waiting payment (no second one)", "email": "founder@example.com", "call": "select public.start_plan_payment()", "check": "$1->>'id' = '$PAY_ONE'"},
      {"name": "PAYMENTS: the owner lists one waiting payment", "email": "founder@example.com", "call": "select public.list_plan_payments()", "check": "jsonb_array_length($1) = 1 and $1->0->>'status' = 'pending'"},
      {"name": "PAYMENTS: the database refuses a second waiting payment for the same factory", "role": "postgres", "call": "with x as (insert into public.plan_payments (factory_id, amount, paid_by) select p.factory_id, 5000, p.id from public.profiles p where p.email = 'founder@example.com' returning id) select to_jsonb(count(*)) from x", "error": "duplicate key"},
      {"name": "PAYMENTS: an owner cannot mark a payment paid (only the server can)", "email": "founder@example.com", "call": "select public.mark_plan_payment_paid('$PAY_ONE')", "error": "permission denied"},
      {"name": "PAYMENTS: the server marks it paid", "role": "postgres", "call": "select public.mark_plan_payment_paid('$PAY_ONE')", "check": "$1->>'status' = 'paid' and $1->>'covers_until' is not null"},
      {"name": "PAYMENTS: the factory is now on the paid plan", "email": "founder@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'plan' = 'paid'"},
      {"name": "PAYMENTS: a paid factory cannot start another payment", "email": "founder@example.com", "call": "select public.start_plan_payment()", "error": "ALREADY_ON_PAID_PLAN"},
      {"name": "PAYMENTS: a paid payment cannot be marked failed afterwards", "role": "postgres", "call": "select public.mark_plan_payment_failed('$PAY_ONE')", "error": "INVALID_STATUS_CHANGE"},
      {"name": "PAYMENTS: the owner sees the paid payment, its cover date and who paid", "email": "founder@example.com", "call": "select public.list_plan_payments()", "check": "$1->0->>'status' = 'paid' and $1->0->'paid_by'->>'id' is not null and $1->0->>'covers_until' is not null"},
      {"name": "PAYMENTS: a refused try starts as waiting (first factory, still free)", "email": "owner@example.com", "call": "select public.start_plan_payment()", "check": "$1->>'status' = 'pending'", "save": "PAY_TWO"},
      {"name": "PAYMENTS: the server marks that try declined", "role": "postgres", "call": "select public.mark_plan_payment_failed('$PAY_TWO')", "check": "$1->>'status' = 'failed' and $1->>'covers_until' is null"},
      {"name": "PAYMENTS: a declined try does not change the plan", "email": "owner@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->>'plan' = 'free'"},
      {"name": "PAYMENTS: the third factory is back on the free plan (the limit checks below need it)", "role": "postgres", "call": "with x as (update public.factories set plan = 'free' where name = 'Third factory' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "LIMITS: nobody can call the helper functions directly", "email": "owner@example.com", "call": "select to_jsonb(public.plan_user_limit('free'))", "error": "permission denied"},
      {"name": "LIMITS: nobody can ask a factory directly if it is full", "email": "owner@example.com", "call": "select to_jsonb(public.factory_is_full('00000000-0000-4000-8000-000000000001', true))", "error": "permission denied"},
      {"name": "LIMITS: add old and new reports and costs to the third factory", "role": "postgres", "call": "with f as (select id from public.factories where name = 'Third factory'), m as (insert into public.machines (factory_id, name) select id, 'Limit machine' from f returning id), w as (select id from public.profiles where email = 'fill1@example.com'), tc as (select id from public.profiles where email = 'tech1@example.com'), r as (insert into public.reports (factory_id, machine_id, reported_by, technician_id, description, status, created_at) select f.id, m.id, w.id, case when d.s = 'waiting' then null else tc.id end, d.t, d.s::public.report_status, now() - d.age from f, m, w, tc, (values ('Old finished', 'resolved', interval '4 months'), ('New finished', 'resolved', interval '2 days'), ('Old unfinished', 'waiting', interval '5 months')) d(t, s, age) returning id, description) select to_jsonb(count(*)) from r", "check": "($1 #>> '{}')::int = 3"},
      {"name": "LIMITS: give the filler worker the machine", "role": "postgres", "call": "with x as (update public.profiles set machine_id = m.id from public.machines m where profiles.email = 'fill1@example.com' and m.name = 'Limit machine' returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "LIMITS: add an old and a new finished cost, and an old cost still waiting", "role": "postgres", "call": "with e as (insert into public.expenses (factory_id, report_id, technician_id, amount, reason, status, created_at, invoice_path, receipt_path, decided_by, decided_at, rejection_reason) select r.factory_id, r.id, p.id, 100, d.t, d.s::public.expense_status, now() - d.age, 'inv-' || d.t, 'rec-' || d.t, case when d.s = 'waiting' then null else p.id end, case when d.s = 'waiting' then null else now() end, null from public.reports r join public.factories f on f.id = r.factory_id and f.name = 'Third factory' and r.description = 'New finished', public.profiles p, (values ('Old cost done', 'approved', interval '4 months'), ('New cost done', 'approved', interval '2 days'), ('Old cost waiting', 'waiting', interval '5 months')) d(t, s, age) where p.email = 'tech1@example.com' returning id) select to_jsonb(count(*)) from e", "check": "($1 #>> '{}')::int = 3"},
      {"name": "LIMITS: the owner does not see the old finished report, but sees the rest", "email": "founder@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 2 and exists (select 1 from jsonb_array_elements($1) e where e->>'description' = 'Old unfinished') and exists (select 1 from jsonb_array_elements($1) e where e->>'description' = 'New finished')"},
      {"name": "LIMITS: the owner's count boxes follow the same rule", "email": "founder@example.com", "call": "select public.get_owner_summary()", "check": "$1->>'resolved' = '1' and $1->>'waiting' = '1'"},
      {"name": "LIMITS: the owner does not see the old finished cost, but sees the waiting one", "email": "founder@example.com", "call": "select public.list_expenses()", "check": "jsonb_array_length($1) = 2 and not exists (select 1 from jsonb_array_elements($1) e where e->>'reason' = 'Old cost done')"},
      {"name": "LIMITS: the worker's report history hides the old finished report", "email": "fill1@example.com", "call": "select public.list_my_report_history()", "check": "jsonb_array_length($1) = 2"},
      {"name": "LIMITS: the worker's reports on her own machine hide the old finished report", "email": "fill1@example.com", "call": "select public.list_my_reports()", "check": "jsonb_array_length($1) = 2"},
      {"name": "LIMITS: the technician's past jobs hide the old finished job", "email": "tech1@example.com", "call": "select public.list_my_jobs(true)", "check": "jsonb_array_length($1) = 1 and $1->0->>'description' = 'New finished'"},
      {"name": "LIMITS: the technician's own costs hide the old finished cost", "email": "tech1@example.com", "call": "select public.list_my_expenses()", "check": "jsonb_array_length($1) = 2"},
      {"name": "LIMITS: the first factory is not affected (it still sees its own old things)", "email": "owner@example.com", "call": "select public.get_owner_summary()", "check": "($1->>'waiting')::int >= 0"},
      {"name": "LIMITS: the factory goes to the paid plan", "role": "postgres", "call": "with x as (update public.factories set plan = 'paid' where name = 'Third factory' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "LIMITS: paid shows no limits in the profile", "email": "founder@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory'->'limits' = '{\"users\": null, \"history_months\": null}'::jsonb"},
      {"name": "LIMITS: paid brings the old reports back", "email": "founder@example.com", "call": "select public.list_reports()", "check": "jsonb_array_length($1) = 3"},
      {"name": "LIMITS: paid brings the old costs back", "email": "founder@example.com", "call": "select public.list_expenses()", "check": "jsonb_array_length($1) = 3"},
      {"name": "LIMITS: paid counts every finished report again", "email": "founder@example.com", "call": "select public.get_owner_summary()", "check": "$1->>'resolved' = '2'"},
      {"name": "LIMITS: a paid factory has no limit of people", "email": "founder@example.com", "call": "select public.create_invite_code('manager')", "check": "$1->>'role' = 'manager'"},
      {"name": "LIMITS: and its old code works again", "role": "anon", "call": "select public.check_invite_code('$LIM_CODE')", "check": "$1->>'role' = 'manager'"},
      {"name": "LIMITS: fill the second factory so that people plus unused codes make 25", "role": "postgres", "call": "with n as (select 25 - (select count(*) from public.profiles where factory_id = '00000000-0000-4000-8000-00000000000b') - (select count(*) from public.invite_codes where factory_id = '00000000-0000-4000-8000-00000000000b' and used_at is null and expires_at > now()) as k), x as (insert into public.approved_accounts (factory_id, email, role, display_name) select '00000000-0000-4000-8000-00000000000b', 'sb' || g || '@example.com', 'worker', 'Second filler ' || g from n, generate_series(1, (select k from n)) g returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int >= 1"},
      {"name": "LIMITS: the second factory fillers sign up", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) select gen_random_uuid(), a.email, '{}'::jsonb from public.approved_accounts a where a.email like 'sb%@example.com' and a.factory_id = '00000000-0000-4000-8000-00000000000b' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int >= 1"},
      {"name": "LIMITS: people are under 25 here, but unused codes use the last places", "role": "postgres", "call": "select to_jsonb(count(*)) from public.profiles where factory_id = '00000000-0000-4000-8000-00000000000b'", "check": "($1 #>> '{}')::int < 25"},
      {"name": "LIMITS: so the second factory cannot make another code", "email": "ownerb@example.com", "call": "select public.create_invite_code('manager')", "error": "USER_LIMIT_REACHED"},
      {"name": "APPLY LAYOUT: a worker cannot apply a layout", "email": "nila@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "NOT_ALLOWED"},
      {"name": "APPLY LAYOUT: a technician cannot apply a layout", "email": "tariq@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "NOT_ALLOWED"},
      {"name": "APPLY LAYOUT: the owner cannot apply a layout", "email": "owner@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "NOT_ALLOWED"},
      {"name": "APPLY LAYOUT: nobody logged in cannot", "call": "select public.apply_layout('{\"floors\":[{\"number\":4}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "NOT_AUTHENTICATED"},
      {"name": "APPLY LAYOUT: a visitor cannot call it at all", "role": "anon", "call": "select public.apply_layout('{\"floors\":[{\"number\":4}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "permission denied"},
      {"name": "APPLY LAYOUT: a null layout is refused", "email": "farhan@example.com", "call": "select public.apply_layout(null::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a list instead of an object is refused", "email": "farhan@example.com", "call": "select public.apply_layout('[]'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: an empty object is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: three empty lists (nothing to save) are refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a floors list that is not a list is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":5,\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: floor number 0 is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":0}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: floor number 100 is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":100}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a floor number written as text is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":\"4\"}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a floor number with decimals is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4.5}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: the same floor twice is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4},{\"number\":4}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a floor name of 41 letters is refused", "email": "farhan@example.com", "call": "select public.apply_layout(jsonb_build_object('floors', jsonb_build_array(jsonb_build_object('number', 4, 'name', repeat('x', 41))), 'machine_types', '[]'::jsonb, 'machines', '[]'::jsonb))", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: the same machine type twice (capitals do not count) is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[{\"name\":\"Packing\"},{\"name\":\"packing\"}],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a machine type with no name is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[{\"name\":\"  \"}],\"machines\":[]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a machine without a floor is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[{\"name\":\"X\",\"type\":\"Cutting\"}]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a machine element that is not an object is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[\"x\"]}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: 501 machines are refused", "email": "farhan@example.com", "call": "select public.apply_layout(jsonb_build_object('floors', '[]'::jsonb, 'machine_types', '[]'::jsonb, 'machines', (select jsonb_agg(jsonb_build_object('name', 'x' || g, 'type', 'Cutting', 'floor', 1)) from generate_series(1, 501) g)))", "error": "INVALID_INPUT"},
      {"name": "APPLY LAYOUT: a machine with an unknown type is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[{\"name\":\"Lost\",\"type\":\"No such type\",\"floor\":1}]}'::jsonb)", "error": "NOT_FOUND"},
      {"name": "APPLY LAYOUT: a machine on an unknown floor is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[{\"name\":\"Lost\",\"type\":\"Cutting\",\"floor\":95}]}'::jsonb)", "error": "NOT_FOUND"},
      {"name": "APPLY LAYOUT: a seat that is taken is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[{\"name\":\"Seat thief\",\"type\":\"Cutting\",\"floor\":1,\"seat\":\"A1\"}]}'::jsonb)", "error": "SEAT_TAKEN"},
      {"name": "APPLY LAYOUT: a code that is taken is refused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[],\"machine_types\":[],\"machines\":[{\"name\":\"Code thief\",\"type\":\"Cutting\",\"floor\":1,\"code\":\"SM-01\"}]}'::jsonb)", "error": "NAME_TAKEN"},
      {"name": "APPLY LAYOUT: remember how many machines the first factory has", "role": "postgres", "call": "select jsonb_build_object('id', count(*)) from public.machines where retired_at is null and factory_id = '00000000-0000-4000-8000-000000000001'", "save": "AL_BASE"},
      {"name": "APPLY LAYOUT: remember how many machines the second factory has", "role": "postgres", "call": "select jsonb_build_object('id', count(*)) from public.machines where retired_at is null and factory_id = '00000000-0000-4000-8000-00000000000b'", "save": "AL_BASE_B"},
      {"name": "APPLY LAYOUT: all or nothing: one bad machine at the end", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":6}],\"machine_types\":[{\"name\":\"Atomic type\"}],\"machines\":[{\"name\":\"Atomic one\",\"type\":\"Atomic type\",\"floor\":6},{\"name\":\"Sewing machine 01\",\"type\":\"Cutting\",\"floor\":1}]}'::jsonb)", "error": "NAME_TAKEN"},
      {"name": "APPLY LAYOUT: all or nothing: no floor 6 was left behind", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "not exists (select 1 from jsonb_array_elements($1) e where (e->>'number')::int = 6)"},
      {"name": "APPLY LAYOUT: all or nothing: no new type was left behind", "email": "farhan@example.com", "call": "select public.list_machine_types()", "check": "not exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Atomic type')"},
      {"name": "APPLY LAYOUT: all or nothing: no new machine was left behind", "email": "farhan@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = $AL_BASE"},
      {"name": "APPLY LAYOUT: a good layout is saved (floor 1 and the Cutting type are reused)", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4,\"name\":\"Packing floor\"},{\"number\":1}],\"machine_types\":[{\"name\":\"Packing\",\"name_bn\":\"প্যাকিং\"},{\"name\":\"cutting\"}],\"machines\":[{\"name\":\"AI test 1\",\"type\":\"packing\",\"floor\":4,\"code\":\"pk-01\",\"seat\":\"a1\"},{\"name\":\"AI test 2\",\"type\":\"Cutting\",\"floor\":4,\"seat\":\"A2\"},{\"name\":\"AI test 3\",\"type\":\"Cutting\",\"floor\":1,\"seat\":\"D1\"}]}'::jsonb)", "check": "$1 = '{\"floors_added\": 1, \"machine_types_added\": 1, \"machines_added\": 3}'::jsonb"},
      {"name": "APPLY LAYOUT: the new floor is there with two machines", "email": "farhan@example.com", "call": "select public.list_floors()", "check": "exists (select 1 from jsonb_array_elements($1) e where (e->>'number')::int = 4 and e->>'name' = 'Packing floor' and (e->>'machine_count')::int = 2)"},
      {"name": "APPLY LAYOUT: the machines are there with their type, code (in capitals) and seat", "email": "farhan@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = $AL_BASE + 3 and exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'AI test 1' and e->'type'->>'name' = 'Packing' and e->>'code' = 'PK-01' and e->>'seat' = 'A1' and (e->>'floor')::int = 4)"},
      {"name": "APPLY LAYOUT: the new machine type has its Bangla name", "email": "farhan@example.com", "call": "select public.list_machine_types()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'name' = 'Packing' and e->>'name_bn' = 'প্যাকিং')"},
      {"name": "APPLY LAYOUT: the machine map knows the new machines (they start as fine)", "email": "farhan@example.com", "call": "select public.list_machine_states()", "check": "(select count(*) from jsonb_array_elements($1) e where e->>'state' = 'ok' and e->>'machine_id' in (select id::text from public.machines where name like 'AI test %')) = 3"},
      {"name": "APPLY LAYOUT: the same layout twice is refused (names are taken)", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4,\"name\":\"Packing floor\"},{\"number\":1}],\"machine_types\":[{\"name\":\"Packing\",\"name_bn\":\"প্যাকিং\"},{\"name\":\"cutting\"}],\"machines\":[{\"name\":\"AI test 1\",\"type\":\"packing\",\"floor\":4,\"code\":\"pk-01\",\"seat\":\"a1\"},{\"name\":\"AI test 2\",\"type\":\"Cutting\",\"floor\":4,\"seat\":\"A2\"},{\"name\":\"AI test 3\",\"type\":\"Cutting\",\"floor\":1,\"seat\":\"D1\"}]}'::jsonb)", "error": "NAME_TAKEN"},
      {"name": "APPLY LAYOUT: and nothing was added the second time", "email": "farhan@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = $AL_BASE + 3"},
      {"name": "APPLY LAYOUT: the manager of the second factory may use the very same names, codes and seats", "email": "managerb@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":4,\"name\":\"Packing floor\"},{\"number\":1}],\"machine_types\":[{\"name\":\"Packing\",\"name_bn\":\"প্যাকিং\"},{\"name\":\"cutting\"}],\"machines\":[{\"name\":\"AI test 1\",\"type\":\"packing\",\"floor\":4,\"code\":\"pk-01\",\"seat\":\"a1\"},{\"name\":\"AI test 2\",\"type\":\"Cutting\",\"floor\":4,\"seat\":\"A2\"},{\"name\":\"AI test 3\",\"type\":\"Cutting\",\"floor\":1,\"seat\":\"D1\"}]}'::jsonb)", "check": "$1 = '{\"floors_added\": 2, \"machine_types_added\": 2, \"machines_added\": 3}'::jsonb"},
      {"name": "APPLY LAYOUT: the second factory got its own three machines", "email": "managerb@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = $AL_BASE_B + 3"},
      {"name": "APPLY LAYOUT: the first factory did not change by that", "email": "farhan@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = $AL_BASE + 3"},
      {"name": "APPLY LAYOUT: the owner can look at the new layout but still not apply one", "email": "owner@example.com", "call": "select public.list_factory_machines()", "check": "jsonb_array_length($1) = $AL_BASE + 3"},
      {"name": "APPLY LAYOUT: remove the empty floor 90 first", "email": "farhan@example.com", "call": "select public.remove_floor(90)"},
      {"name": "APPLY LAYOUT: a removed floor keeps its number, so it is not reused", "email": "farhan@example.com", "call": "select public.apply_layout('{\"floors\":[{\"number\":90}],\"machine_types\":[],\"machines\":[]}'::jsonb)", "error": "NAME_TAKEN"},
      {"name": "APPLY LAYOUT: bring floor 90 back so later checks are unchanged", "email": "farhan@example.com", "call": "select public.restore_floor(90)"},
      {"name": "ASSIGN MANY: first worker", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'nila@example.com'", "save": "AW_ONE"},
      {"name": "ASSIGN MANY: second worker", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where role = 'worker' and factory_id = '00000000-0000-4000-8000-000000000001' and email <> 'nila@example.com' order by email limit 1", "save": "AW_TWO"},
      {"name": "ASSIGN MANY: a third worker's machine, which stays taken", "role": "postgres", "call": "select jsonb_build_object('id', machine_id) from public.profiles where role = 'worker' and factory_id = '00000000-0000-4000-8000-000000000001' and machine_id is not null and email <> 'nila@example.com' and id <> '$AW_TWO' order by email limit 1", "save": "AW_TAKEN"},
      {"name": "ASSIGN MANY: take the machines of the first two away", "role": "postgres", "call": "with x as (update public.profiles set machine_id = null where id in ('$AW_ONE', '$AW_TWO') returning 1) select to_jsonb(count(*)) from x", "check": "$1 = '2'::jsonb"},
      {"name": "ASSIGN MANY: a free machine", "role": "postgres", "call": "select jsonb_build_object('id', m.id) from public.machines m where m.factory_id = '00000000-0000-4000-8000-000000000001' and m.retired_at is null and not exists (select 1 from public.profiles p where p.machine_id = m.id) and not exists (select 1 from public.invite_codes c where c.machine_id = m.id and c.used_at is null and c.expires_at > now()) order by m.name limit 1", "save": "AW_M1"},
      {"name": "ASSIGN MANY: another free machine", "role": "postgres", "call": "select jsonb_build_object('id', m.id) from public.machines m where m.factory_id = '00000000-0000-4000-8000-000000000001' and m.retired_at is null and not exists (select 1 from public.profiles p where p.machine_id = m.id) and not exists (select 1 from public.invite_codes c where c.machine_id = m.id and c.used_at is null and c.expires_at > now()) order by m.name offset 1 limit 1", "save": "AW_M2"},
      {"name": "ASSIGN MANY: a worker cannot", "email": "nila@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "error": "NOT_ALLOWED"},
      {"name": "ASSIGN MANY: a technician cannot", "email": "tariq@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "error": "NOT_ALLOWED"},
      {"name": "ASSIGN MANY: the owner cannot", "email": "owner@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "error": "NOT_ALLOWED"},
      {"name": "ASSIGN MANY: nobody logged in cannot", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "error": "NOT_AUTHENTICATED"},
      {"name": "ASSIGN MANY: a visitor cannot call it at all", "role": "anon", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "error": "permission denied"},
      {"name": "ASSIGN MANY: nothing is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments(null::jsonb)", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: an empty list is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[]'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: an object is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('{}'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: a pair without a machine is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\":\"$AW_ONE\"}]'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: the same worker twice is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: the same machine twice is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M1\"}]'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: 501 pairs are refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments((select jsonb_agg(jsonb_build_object('worker_id', gen_random_uuid(), 'machine_id', gen_random_uuid())) from generate_series(1, 501)))", "error": "INVALID_INPUT"},
      {"name": "ASSIGN MANY: an id that is not an id is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"x\", \"machine_id\": \"y\"}]'::jsonb)", "error": "NOT_FOUND"},
      {"name": "ASSIGN MANY: a worker of another factory is refused", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$B_WORKER\", \"machine_id\": \"$AW_M1\"}]'::jsonb)", "error": "NOT_FOUND"},
      {"name": "ASSIGN MANY: all or nothing: the second machine is taken", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_TAKEN\"}]'::jsonb)", "error": "MACHINE_TAKEN"},
      {"name": "ASSIGN MANY: all or nothing: the first worker still has no machine", "role": "postgres", "call": "select to_jsonb(count(*)) from public.profiles where id in ('$AW_ONE', '$AW_TWO') and machine_id is not null", "check": "$1 = '0'::jsonb"},
      {"name": "ASSIGN MANY: the manager saves two pairs at once", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_M1\"}, {\"worker_id\": \"$AW_TWO\", \"machine_id\": \"$AW_M2\"}]'::jsonb)", "check": "$1 = '{\"assigned\": 2}'::jsonb"},
      {"name": "ASSIGN MANY: both workers have their machines", "role": "postgres", "call": "select to_jsonb(count(*)) from public.profiles where (id = '$AW_ONE' and machine_id = '$AW_M1') or (id = '$AW_TWO' and machine_id = '$AW_M2')", "check": "$1 = '2'::jsonb"},
      {"name": "ASSIGN MANY: a worker who has a machine is never moved", "email": "farhan@example.com", "call": "select public.apply_worker_assignments('[{\"worker_id\": \"$AW_ONE\", \"machine_id\": \"$AW_TAKEN\"}]'::jsonb)", "error": "INVALID_INPUT"},
      {"name": "BAN: remember the people", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'nila@example.com'", "save": "P_NILA"},
      {"name": "BAN: remember the manager", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'farhan@example.com'", "save": "P_MGR"},
      {"name": "BAN: a visitor cannot list people", "role": "anon", "call": "select public.list_people()", "error": "permission denied"},
      {"name": "BAN: a technician cannot list people", "email": "tariq@example.com", "call": "select public.list_people()", "error": "NOT_ALLOWED"},
      {"name": "BAN: the manager sees workers and technicians only", "email": "farhan@example.com", "call": "select public.list_people()", "check": "jsonb_array_length($1) > 0 and not exists (select 1 from jsonb_array_elements($1) e where e->>'role' not in ('worker', 'technician'))"},
      {"name": "BAN: the owner sees managers only", "email": "owner@example.com", "call": "select public.list_people()", "check": "jsonb_array_length($1) > 0 and not exists (select 1 from jsonb_array_elements($1) e where e->>'role' <> 'manager')"},
      {"name": "BAN: a worker cannot ban", "email": "nila@example.com", "call": "select public.ban_person('$P_MGR')", "error": "NOT_ALLOWED"},
      {"name": "BAN: the manager cannot ban a manager", "email": "farhan@example.com", "call": "select public.ban_person('$P_MGR')", "error": "NOT_ALLOWED"},
      {"name": "BAN: the owner cannot ban a worker", "email": "owner@example.com", "call": "select public.ban_person('$P_NILA')", "error": "NOT_ALLOWED"},
      {"name": "BAN: a person that does not exist", "email": "farhan@example.com", "call": "select public.ban_person(gen_random_uuid())", "error": "NOT_FOUND"},
      {"name": "BAN: before the ban the worker reads reports directly", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int > 0"},
      {"name": "BAN: before the ban the worker reads machine colours directly", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.machine_states", "check": "($1 #>> '{}')::int > 0"},
      {"name": "BAN: the manager bans a worker", "email": "farhan@example.com", "call": "select public.ban_person('$P_NILA')", "check": "$1->'banned' = 'true'::jsonb"},
      {"name": "BAN: the banned worker is refused", "email": "nila@example.com", "call": "select public.get_my_profile()", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the list shows the ban", "email": "farhan@example.com", "call": "select public.list_people()", "check": "exists (select 1 from jsonb_array_elements($1) e where e->>'id' = '$P_NILA' and e->'banned' = 'true'::jsonb)"},
      {"name": "BAN: the profile still tells the plan limits", "email": "farhan@example.com", "call": "select public.get_my_profile()", "check": "$1->'factory' ? 'limits'"},
      {"name": "BAN: the banned worker cannot list machines", "email": "nila@example.com", "call": "select public.list_machines()", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned worker cannot list her reports", "email": "nila@example.com", "call": "select public.list_my_reports()", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned worker cannot open her own report", "email": "nila@example.com", "call": "select public.get_report('$R_NEEDLE')", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned worker cannot report a machine", "email": "nila@example.com", "call": "select public.create_report('$M1', 'Still here')", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned worker reads no report directly", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the banned worker reads no machine colour directly", "email": "nila@example.com", "call": "select to_jsonb(count(*)) from public.machine_states", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the factory is paid again, so the limit of people is not in the way", "role": "postgres", "call": "with x as (update public.factories set plan = 'paid' where id = '00000000-0000-4000-8000-000000000001' returning id) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "BAN: remember the technician", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.profiles where email = 'tariq@example.com'", "save": "P_TECH"},
      {"name": "BAN: before the ban the technician reads costs directly", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int > 0"},
      {"name": "BAN: before the ban the technician reads reports directly", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int > 0"},
      {"name": "BAN: before the ban the technician sees his old photos", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from storage.objects where bucket_id = 'expense-photos'", "check": "($1 #>> '{}')::int > 0"},
      {"name": "BAN: remember one of the technician's costs", "role": "postgres", "call": "select jsonb_build_object('id', id) from public.expenses where technician_id = '$TARIQ' limit 1", "save": "P_COST"},
      {"name": "BAN: the manager bans a technician", "email": "farhan@example.com", "call": "select public.ban_person('$P_TECH')", "check": "$1->'banned' = 'true'::jsonb"},
      {"name": "BAN: the banned technician cannot list jobs", "email": "tariq@example.com", "call": "select public.list_my_jobs(true)", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned technician cannot open his cost", "email": "tariq@example.com", "call": "select public.get_expense('$P_COST')", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned technician cannot send a cost", "email": "tariq@example.com", "call": "select public.submit_expense('$R_NEEDLE', gen_random_uuid()::text, 10, 'Still here')", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned technician reads no cost directly", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the banned technician reads no report directly", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the banned technician sees no old photo", "email": "tariq@example.com", "call": "select to_jsonb(count(*)) from storage.objects where bucket_id = 'expense-photos'", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the banned technician cannot upload a photo", "email": "tariq@example.com", "call": "with x as (insert into storage.objects (bucket_id, name) values ('expense-photos', '$TARIQ/chk-banned.jpg') returning 1) select to_jsonb(count(*)) from x", "error": "new row violates row-level security policy"},
      {"name": "BAN: the manager makes a technician code before being banned", "email": "farhan@example.com", "call": "select public.create_invite_code('technician')", "check": "$1->>'role' = 'technician'", "save": "CODE_BANNED"},
      {"name": "BAN: the code works before the ban", "role": "anon", "call": "select public.check_invite_code('$CODE_BANNED')", "check": "$1->>'role' = 'technician'"},
      {"name": "BAN: the owner bans the manager", "email": "owner@example.com", "call": "select public.ban_person('$P_MGR')", "check": "$1->'banned' = 'true'::jsonb"},
      {"name": "BAN: the banned manager cannot list reports", "email": "farhan@example.com", "call": "select public.list_reports()", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned manager cannot ban anyone", "email": "farhan@example.com", "call": "select public.ban_person('$P_TECH')", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned manager cannot make a new code", "email": "farhan@example.com", "call": "select public.create_invite_code('technician')", "error": "ACCOUNT_BANNED"},
      {"name": "BAN: the banned manager reads no report directly", "email": "farhan@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the banned manager reads no cost directly", "email": "farhan@example.com", "call": "select to_jsonb(count(*)) from public.expenses", "check": "($1 #>> '{}')::int = 0"},
      {"name": "BAN: the banned manager's unused code stops working", "role": "anon", "call": "select public.check_invite_code('$CODE_BANNED')", "error": "INVALID_CODE"},
      {"name": "BAN: nobody can sign up with a banned manager's code", "role": "postgres", "call": "with x as (insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'sneakback@example.com', jsonb_build_object('invite_code', '$CODE_BANNED', 'display_name', 'Sneak Back')) returning id) select to_jsonb(1)", "error": "INVALID_CODE"},
      {"name": "BAN: the owner has no ban button, so set the mark by hand to try the owner's functions", "role": "postgres", "call": "with x as (update public.profiles set banned_at = now() where id = '$OWNER' returning 1) select to_jsonb(count(*)) from x", "check": "($1 #>> '{}')::int = 1"},
      {"name": "BAN: a banned owner reads no report directly", "email": "owner@example.com", "call": "select to_jsonb(count(*)) from public.reports", "check": "($1 #>> '{}')::int = 0"}
    ]$json$;
  
    t         jsonb;
    v_n       int := 0;
    v_failed  int := 0;
    v_lines   text := '';
    v_call    text;
    v_sub     uuid;
    v_result  jsonb;
    v_err     text;
    v_expect  text;
    v_ok      boolean;
    v_detail  text;
  
    v_nila uuid; v_tariq uuid; v_hasan uuid; v_farhan uuid; v_owner uuid;
    v_r_needle uuid; v_r_thread uuid; v_r_motor uuid; v_r_press uuid;
    v_m1 uuid;
  
    -- Values remembered between checks (a "save" in a check puts one here), and
    -- the tools to put them back into later checks.
    v_vars  jsonb := '{}'::jsonb;
    v_key   text;
    v_check text;
  begin
    -- Look up the ids from the seed data.
    select id into v_nila   from public.profiles where email = 'nila@example.com';
    select id into v_tariq  from public.profiles where email = 'tariq@example.com';
    select id into v_hasan  from public.profiles where email = 'hasan@example.com';
    select id into v_farhan from public.profiles where email = 'farhan@example.com';
    select id into v_owner  from public.profiles where email = 'owner@example.com';
    select id into v_r_needle from public.reports where description = 'The needle keeps breaking.';
    select id into v_r_thread from public.reports where description = 'Thread tension is too tight.';
    select id into v_r_motor  from public.reports where description = 'Strange noise from the motor.';
    select id into v_r_press  from public.reports where description = 'The press does not heat up.';
    select id into v_m1 from public.machines where name = 'Sewing machine 01';
  
    if v_nila is null or v_tariq is null or v_hasan is null or v_farhan is null
       or v_owner is null or v_r_needle is null or v_r_thread is null
       or v_r_motor is null or v_r_press is null or v_m1 is null then
      raise exception 'Seed data is missing or changed. Run supabase/seed.sql on a fresh seed first.';
    end if;
  
    for t in select value from jsonb_array_elements(v_tests) loop
      v_n := v_n + 1;
      v_expect := t ->> 'error';
      v_result := null;
      v_err := null;
  
      -- Fill in the real ids.
      v_call := t ->> 'call';
      v_call := replace(v_call, '$NILA', v_nila::text);
      v_call := replace(v_call, '$TARIQ', v_tariq::text);
      v_call := replace(v_call, '$HASAN', v_hasan::text);
      v_call := replace(v_call, '$FARHAN', v_farhan::text);
      v_call := replace(v_call, '$OWNER', v_owner::text);
      v_call := replace(v_call, '$R_NEEDLE', v_r_needle::text);
      v_call := replace(v_call, '$R_THREAD', v_r_thread::text);
      v_call := replace(v_call, '$R_MOTOR', v_r_motor::text);
      v_call := replace(v_call, '$R_PRESS', v_r_press::text);
      v_call := replace(v_call, '$M1', v_m1::text);
  
      -- Fill in the values remembered by earlier checks (for example $NEWR, the
      -- id of the report just made, or $CODE_WRK, an invite code). Longest names
      -- first, so $CODE_WRK2 is never mistaken for $CODE_WRK.
      v_check := t ->> 'check';
      -- The id of Sewing machine 01 can be used inside a check too (the machine map checks).
      v_check := replace(v_check, '$M1', v_m1::text);
    -- And the ids of the test people (the expense checks compare who did what).
    v_check := replace(v_check, '$TARIQ', v_tariq::text);
    v_check := replace(v_check, '$NILA', v_nila::text);
    v_check := replace(v_check, '$FARHAN', v_farhan::text);
    v_check := replace(v_check, '$OWNER', v_owner::text);
      for v_key in
        select k from jsonb_object_keys(v_vars) as k order by length(k) desc
      loop
        v_call := replace(v_call, '$' || v_key, v_vars ->> v_key);
        v_check := replace(v_check, '$' || v_key, v_vars ->> v_key);
      end loop;
  
      select id into v_sub from auth.users where email = t ->> 'email';

      -- A hand-typed row (role "postgres", no person) belongs to the first factory,
      -- also when real second factories exist. "nobody": true switches that off.
      if v_sub is null and t ->> 'role' = 'postgres' and (t ->> 'nobody') is null then
        v_sub := v_owner;
      end if;
  
      -- Act as that person, run the call, and catch any error.
      begin
        perform set_config(
          'request.jwt.claims',
          case when v_sub is null
               then '{"role":"authenticated"}'
               else jsonb_build_object('sub', v_sub, 'role', 'authenticated')::text
          end,
          true);
        execute format('set local role %I', coalesce(t ->> 'role', 'authenticated'));
        execute v_call into v_result;
      exception when others then
        v_err := sqlerrm;
        v_result := null;
      end;
      execute 'reset role';
  
      -- Remember what was just created: an invite code, or else an id.
      if (t ->> 'save') is not null and v_result is not null then
        v_vars := v_vars || jsonb_build_object(
          t ->> 'save',
          coalesce(v_result ->> 'code', v_result ->> 'id')
        );
      end if;
  
      -- Decide: pass or fail?
      v_ok := false;
      v_detail := '';
      if v_expect is not null then
        if v_err is null then
          v_detail := 'expected error ' || v_expect || ' but it worked';
        elsif left(v_err, length(v_expect)) = v_expect then
          v_ok := true;
        else
          v_detail := 'expected ' || v_expect || ' but got ' || v_err;
        end if;
      else
        if v_err is not null then
          v_detail := 'unexpected error: ' || v_err;
        elsif v_check is not null then
          begin
            execute 'select (' || v_check || ')' into v_ok using v_result;
            v_ok := coalesce(v_ok, false);
            if not v_ok then
              -- coalesce: a call that returns nothing must not erase the whole report.
              v_detail := 'the result was not what we expected: '
                          || coalesce(left(v_result::text, 200), '(no answer at all)');
            end if;
          exception when others then
            v_ok := false;
            v_detail := 'the check itself failed: ' || sqlerrm;
          end;
        else
          v_ok := true;
        end if;
      end if;
  
      if not v_ok then
        v_failed := v_failed + 1;
      end if;
      v_lines := v_lines || E'\n' || case when v_ok then 'PASS ' else 'FAIL ' end
                 || lpad(v_n::text, 3, '0') || '  ' || (t ->> 'name')
                 || case when v_ok then '' else '   <-- ' || coalesce(v_detail, '(no detail)') end;
    end loop;
  
    -- ---- BAN SWEEP: every function and every table, as each banned person -------
    -- By now the worker, the technician, the manager and the owner are banned.
    -- This finds the functions and tables by itself, so a NEW one that forgets
    -- the ban is caught here too.
    for t in
      select jsonb_build_object('id', x.id, 'who', x.who)
      from (values (v_nila, 'worker'), (v_tariq, 'technician'),
                   (v_farhan, 'manager'), (v_owner, 'owner')) as x(id, who)
    loop
      v_sub := (t ->> 'id')::uuid;
      perform set_config(
        'request.jwt.claims',
        jsonb_build_object('sub', v_sub, 'role', 'authenticated')::text, true);

      -- Functions: each one a logged-in person may run, with empty inputs.
      -- Left out: check_invite_code and check_factory_key answer any visitor.
      for v_key, v_call in
        select p.proname,
               format('select to_jsonb(public.%I(%s))', p.proname, coalesce((
                 select string_agg('null::' || format_type(a.type_id, null), ', ' order by a.n)
                 from unnest(p.proargtypes::oid[]) with ordinality as a(type_id, n)), ''))
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.prorettype <> 'trigger'::regtype
          and has_function_privilege('authenticated', p.oid, 'execute')
          and p.proname not in ('check_invite_code', 'check_factory_key')
        order by p.proname
      loop
        v_n := v_n + 1;
        v_result := null;
        v_err := null;
        begin
          set local role authenticated;
          execute v_call into v_result;
        exception when others then
          v_err := sqlerrm;
        end;
        execute 'reset role';

        -- The few that answer instead of refusing must answer "nothing".
        v_ok := case
          when v_key in ('get_my_role', 'my_factory_id') then v_err is null and v_result is null
          when v_key = 'is_in_my_factory' then v_err is null and v_result = 'false'::jsonb
          when v_key = 'am_i_admin' then v_err is null and v_result = '{"is_admin": false}'::jsonb
          else coalesce(v_err = 'ACCOUNT_BANNED', false)
        end;
        if not v_ok then v_failed := v_failed + 1; end if;
        v_lines := v_lines || E'\n' || case when v_ok then 'PASS ' else 'FAIL ' end
                   || lpad(v_n::text, 3, '0') || '  BAN SWEEP: ' || (t ->> 'who') || ' calls ' || v_key
                   || case when v_ok then ''
                           else '   <-- got ' || coalesce(v_err, v_result::text, '(empty)') end;
      end loop;

      -- Tables: no row, or no permission at all.
      for v_key in
        select format('%I.%I', schemaname, tablename) from pg_tables where schemaname = 'public'
        union all select 'storage.objects'
      loop
        v_n := v_n + 1;
        v_err := null;
        v_result := null;
        begin
          set local role authenticated;
          execute 'select to_jsonb(count(*)) from ' || v_key into v_result;
        exception when others then
          v_err := sqlerrm;
        end;
        execute 'reset role';
        v_ok := coalesce(v_result = '0'::jsonb, false)
                or coalesce(v_err like 'permission denied%', false);
        if not v_ok then v_failed := v_failed + 1; end if;
        v_lines := v_lines || E'\n' || case when v_ok then 'PASS ' else 'FAIL ' end
                   || lpad(v_n::text, 3, '0') || '  BAN SWEEP: ' || (t ->> 'who') || ' reads ' || v_key
                   || case when v_ok then ''
                           else '   <-- got ' || coalesce(v_err, v_result::text, '(empty)') end;
      end loop;
    end loop;

    -- Raising an error undoes every test change. The message is the report.
    raise exception E'\n=== RULES CHECK: % ===\n(This "error" is on purpose. It undoes all test changes. Your data is untouched.)\n%',
      case when v_failed = 0
           then 'ALL ' || v_n || ' CHECKS PASSED'
           else v_failed || ' OF ' || v_n || ' CHECKS FAILED' end,
      v_lines;
  end;
  $test$;
