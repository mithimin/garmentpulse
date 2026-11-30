-- =============================================================================
-- Migration 20261202100000: part limits, no photos and job details together
-- =============================================================================
-- What this file does, in plain words:
--   Two changes to repair costs were made at the same time, on two branches:
--     * a limit for each PART TYPE (20261130103000 and 20261130110000), which
--       still asked for the invoice and receipt photos, and
--     * NO PHOTOS (20261130100000_expense_no_photos) and a saved copy of the
--       JOB DETAILS (20261201100000), which knew nothing about part types.
--   This file is the one final version that has all three:
--     1. A repair cost needs no photos. Old costs keep the photos they have.
--     2. Every cost has a part type, and the limit of THAT part decides:
--        at or under it is approved; over it, or no limit, waits for the owner.
--     3. The database copies the job's details into the cost when it is sent.
--
-- WHICH FILES TO RUN
--   * On a database built from nothing: run every file in order. This one
--     comes last and tidies up after the others.
--   * On the team's real project (2026-11-30): the two part-limit files were
--     already run. Run ONLY THIS FILE. Do NOT run 20261130100000_expense_no_photos
--     (it would fail) or 20261201100000_expense_job_details (it would bring back
--     a way to send costs that skips the part limits). This file does their work.
--
-- Contract: docs/api-contract.md section 4.8.
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. The columns: photos may be empty, job details have a place
-- -----------------------------------------------------------------------------
alter table public.expenses alter column invoice_path drop not null;
alter table public.expenses alter column receipt_path drop not null;
alter table public.expenses add column if not exists job_details jsonb;


-- -----------------------------------------------------------------------------
-- 2. One Expense, in the shape of docs/api-contract.md section 3
-- -----------------------------------------------------------------------------
-- invoice_path and receipt_path stay in the answer: old costs still have them.
create or replace function public.expense_json(p_expense public.expenses)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_expense.id,
    'report', (
      select jsonb_build_object(
        'id', r.id,
        'description', r.description,
        'machine', jsonb_build_object(
          'id', m.id, 'name', m.name, 'name_bn', m.name_bn,
          'code', m.code, 'seat', m.seat, 'floor', m.floor
        )
      )
      from public.reports r
      join public.machines m on m.id = r.machine_id
      where r.id = p_expense.report_id
    ),
    'part_type', (
      select jsonb_build_object('id', pt.id, 'name', pt.name)
      from public.part_types pt
      where pt.id = p_expense.part_type_id
    ),
    'amount', p_expense.amount,
    'reason', p_expense.reason,
    'status', p_expense.status,
    'technician', public.person_json(p_expense.technician_id),
    'invoice_path', p_expense.invoice_path,
    'receipt_path', p_expense.receipt_path,
    'job_details', p_expense.job_details,
    'limit_at_submit', p_expense.limit_at_submit,
    'decided_by', public.person_json(p_expense.decided_by),
    'decided_at', p_expense.decided_at,
    'rejection_reason', p_expense.rejection_reason,
    'recorded_by', public.person_json(p_expense.recorded_by),
    'recorded_at', p_expense.recorded_at,
    'created_at', p_expense.created_at,
    'updated_at', p_expense.updated_at
  );
$$;


-- -----------------------------------------------------------------------------
-- 3. Only ONE way to send a cost: report, part, amount, reason
-- -----------------------------------------------------------------------------
-- Every older version is removed, so nobody can send a cost around the limits.
drop function if exists public.submit_expense(text, numeric, text, text, text);
drop function if exists public.submit_expense(text, text, numeric, text, text, text);
drop function if exists public.submit_expense(text, numeric, text);

create function public.submit_expense(
  report_id    text,
  part_type_id text,
  amount       numeric,
  reason       text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me      uuid;
  v_report  public.reports;
  v_part    public.part_types;
  v_reason  text;
  v_limit   numeric(12, 2);
  v_details jsonb;
  v_expense public.expenses;
begin
  perform public.require_role(array['technician']::public.user_role[]);
  v_me := (select auth.uid());

  -- The job: it exists, it is mine, I accepted it, and I started it.
  select * into v_report
  from public.reports r
  where r.id = public.try_uuid(submit_expense.report_id)
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_report.technician_id is distinct from v_me then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_report.accepted_at is null then
    raise exception 'JOB_NOT_ACCEPTED';
  end if;
  if v_report.status = 'waiting' then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;

  -- The part: it must be a real part type.
  if public.try_uuid(submit_expense.part_type_id) is null then
    raise exception 'INVALID_INPUT';
  end if;
  select * into v_part
  from public.part_types pt
  where pt.id = public.try_uuid(submit_expense.part_type_id);
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  -- The amount and the reason.
  if not public.is_money(submit_expense.amount) or submit_expense.amount = 0 then
    raise exception 'INVALID_INPUT';
  end if;
  v_reason := trim(coalesce(submit_expense.reason, ''));
  if length(v_reason) not between 1 and 500 then
    raise exception 'INVALID_INPUT';
  end if;

  -- The job details, copied from the database now (the app cannot change them).
  v_details := jsonb_build_object(
    'machine', (
      select jsonb_build_object(
        'id', m.id, 'name', m.name, 'name_bn', m.name_bn,
        'code', m.code, 'seat', m.seat, 'floor', m.floor
      )
      from public.machines m
      where m.id = v_report.machine_id
    ),
    'problem', v_report.description,
    'reported_by', public.person_json(v_report.reported_by),
    'reported_at', v_report.created_at,
    'accepted_at', v_report.accepted_at,
    'job_status', v_report.status,
    'finished_at', case when v_report.status = 'resolved' then v_report.updated_at end
  );

  -- The limit of THIS part. At or under it: approved. Over it, or no limit: waits.
  v_limit := public.current_part_limit(v_part.id);

  insert into public.expenses (
    report_id, technician_id, part_type_id, amount, reason, status,
    limit_at_submit, job_details
  )
  values (
    v_report.id, v_me, v_part.id, submit_expense.amount, v_reason,
    case
      when v_limit is not null and submit_expense.amount <= v_limit
        then 'approved'::public.expense_status
      else 'waiting'::public.expense_status
    end,
    v_limit, v_details
  )
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;

revoke all on function public.submit_expense(text, text, numeric, text) from public, anon;
grant execute on function public.submit_expense(text, text, numeric, text) to authenticated;


-- -----------------------------------------------------------------------------
-- 4. Write it in the notebook of run files (migration 20261128100000), if present
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('public.applied_migrations') is not null then
    insert into public.applied_migrations (name, note) values
      ('20261130103000_expense_part_limits.sql', 'run by hand 2026-11-30'),
      ('20261130110000_part_limit_order.sql', 'run by hand 2026-11-30'),
      ('20261130100000_expense_no_photos.sql', 'do not run: done by 20261202100000'),
      ('20261201100000_expense_job_details.sql', 'do not run: done by 20261202100000'),
      ('20261202100000_expense_part_limits_without_photos.sql', 'this file')
    on conflict (name) do nothing;
  end if;
end;
$$;
