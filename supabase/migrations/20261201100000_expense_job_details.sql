-- =============================================================================
-- Migration 20261201100000: the receipt keeps the job details
-- =============================================================================
-- What this file does, in plain words:
--   1. Adds a column `job_details` to expenses. It is a copy, taken when the
--      technician sends the receipt, of the job's details: the machine and its
--      place, the problem, who reported it, when, and how far the job went.
--   2. submit_expense fills that copy itself, from the database. The app does
--      not send it, so nobody can change it on the way.
--   3. expense_json (the answer shape of every expense) now includes it.
--
-- The copy never changes later, so the manager sees the details as they were
-- when the receipt was sent. Old expenses have no copy (job_details is empty).
--
-- Contract: docs/api-contract.md section 3 and section 4.8 (updated in the same change).
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. The new column (empty for old expenses)
-- -----------------------------------------------------------------------------
alter table public.expenses add column job_details jsonb;


-- -----------------------------------------------------------------------------
-- 2. expense_json now also returns job_details
-- -----------------------------------------------------------------------------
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
-- 3. submit_expense copies the job details into the expense
-- -----------------------------------------------------------------------------
-- Same inputs, results and error codes as migration 20261130100000.
create or replace function public.submit_expense(
  report_id text,
  amount    numeric,
  reason    text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me      uuid;
  v_report  public.reports;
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

  -- One technician sends one expense at a time.
  perform pg_advisory_xact_lock(hashtext('expense:' || v_me::text));

  -- Under or at the limit: approved. Over it, or no limit: wait for the owner.
  select s.limit_amount into v_limit from public.expense_settings s;

  insert into public.expenses (
    report_id, technician_id, amount, reason, status,
    invoice_path, receipt_path, limit_at_submit, job_details
  )
  values (
    v_report.id, v_me, submit_expense.amount, v_reason,
    case
      when v_limit is not null and submit_expense.amount <= v_limit
        then 'approved'::public.expense_status
      else 'waiting'::public.expense_status
    end,
    null, null, v_limit, v_details
  )
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;
