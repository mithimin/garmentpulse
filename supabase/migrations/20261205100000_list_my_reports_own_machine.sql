-- =============================================================================
-- Migration 20261205100000: a worker's list has only her own machine's reports
-- =============================================================================
-- What this file does, in plain words:
--   list_my_reports() used to send a worker EVERY report she had made. Older
--   reports on other machines were included, so the phone had to hide them.
--   Now the database itself sends only the reports on the worker's OWN machine
--   (profiles.machine_id). A worker with no machine gets an empty list.
--
-- Same inputs, same result shape and same error codes as before. Only the rows
-- it returns change. "create or replace" keeps the permissions.
--
-- Contract: docs/api-contract.md section 4.3 (updated in the same change).
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================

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
      -- Only the reports on MY machine. No machine assigned means no reports.
      and r.machine_id = (
        select p.machine_id from public.profiles p where p.id = (select auth.uid())
      )
  );
end;
$$;
