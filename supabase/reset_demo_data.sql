-- =============================================================================
-- Reset the demo data (run by hand in the Supabase SQL Editor)
-- =============================================================================
-- What this file does, in plain words:
--   Every test and every rehearsal leaves clutter behind: extra reports,
--   changed statuses, busy technicians, repair costs, and invite codes that
--   nobody used. This file puts the REPORTS, the EXPENSES, the owner's
--   EXPENSE LIMIT and the INVITE CODES back to a clean slate, so you can start
--   from the story in supabase/seed.sql again.
--
--   It does NOT delete the uploaded invoice and receipt photos (Supabase does
--   not allow deleting stored files with SQL). To remove them: dashboard >
--   Storage > expense-photos. Leftover photos do no harm to the checks.
--
-- HOW TO USE (two steps, in this order):
--   1. Run THIS file.   (it deletes all expenses, reports and invite codes)
--   2. Run supabase/seed.sql.  (it puts the 4 story reports back)
--
-- AFTER BOTH STEPS the database holds exactly:
--   * the 5 test people and 5 machines, with EMPTY Bangla names (fill them after
--     the checks with supabase/fill_bangla_test_names.sql),
--   * no invite codes at all (the rules check makes its own and counts them),
--   * no expenses and no expense limit,
--   * 4 reports: one in progress with Tariq (so he is busy), two waiting in
--     the queue, and one resolved by Hasan (a past job). Hasan is free.
--
-- SAFETY: this file refuses to run if it finds any account whose email does
-- not end in "@example.com". That way it can never wipe the reports of a real
-- factory by accident. Test accounts only.
--
-- Only the FIRST factory (the test one, migration 20261211100000) is cleaned.
-- Other factories are never touched.
--
-- This deletes data. Do not run it unless you mean it.
-- =============================================================================

do $$
declare
  v_real_accounts int;
begin
  select count(*) into v_real_accounts
  from public.profiles
  where email not like '%@example.com'
    and factory_id = '00000000-0000-4000-8000-000000000001';

  if v_real_accounts > 0 then
    raise exception
      'Reset refused: found % account(s) that do not end in @example.com. This file is for test data only.',
      v_real_accounts;
  end if;
end;
$$;

-- Delete every expense first (a report with an expense cannot be deleted), and
-- forget the owner's limit.
delete from public.expenses where factory_id = '00000000-0000-4000-8000-000000000001';
delete from public.expense_settings where factory_id = '00000000-0000-4000-8000-000000000001';
-- Forget the limits set for each part. The five part types themselves stay.
delete from public.part_limits where factory_id = '00000000-0000-4000-8000-000000000001';

-- Forget how many chatbot questions were asked.
delete from public.assistant_usage where factory_id = '00000000-0000-4000-8000-000000000001';

-- Delete every report. People, machines and logins stay.
delete from public.reports where factory_id = '00000000-0000-4000-8000-000000000001';

-- Delete every invite code, used or not. A code left over from a manual test
-- would show up in the owner's and the managers' lists and confuse the rules
-- check, which counts them. (People who already signed up with a code keep
-- their accounts; they only forget which code they used.)
delete from public.invite_codes where factory_id = '00000000-0000-4000-8000-000000000001';

-- Nobody keeps a machine (supabase/seed.sql gives Nila hers again).
update public.profiles set machine_id = null
where machine_id is not null and factory_id = '00000000-0000-4000-8000-000000000001';

-- Take back layout changes made while testing: extra machines, types and floors
-- go, so supabase/seed.sql can put the 45 machines back as they were.
delete from public.machines
where factory_id = '00000000-0000-4000-8000-000000000001'
  and name !~ '^(Buttonhole machine 0[1-3]|Cutting machine 0[1-5]|Overlock machine 0[1-8]|Pressing machine 0[1-4]|Sewing machine (0[1-9]|1[0-9]|2[0-5]))$';
update public.machines
set seat = null, floor = null, type_id = null, retired_floor = null, retired_seat = null
where factory_id = '00000000-0000-4000-8000-000000000001';
delete from public.machine_types where factory_id = '00000000-0000-4000-8000-000000000001';
delete from public.factory_floors where factory_id = '00000000-0000-4000-8000-000000000001';

-- Empty the Bangla names again. The rules check expects them empty. After the
-- checks, supabase/fill_bangla_test_names.sql writes them back for the demo.
update public.profiles set display_name_bn = null
where display_name_bn is not null and factory_id = '00000000-0000-4000-8000-000000000001';
update public.machines set name_bn = null
where name_bn is not null and factory_id = '00000000-0000-4000-8000-000000000001';

-- Now run supabase/seed.sql to put the 4 story reports back.
