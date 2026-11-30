-- =============================================================================
-- Migration 20261130100000: repair costs no longer need photos
-- =============================================================================
-- What this file does, in plain words:
--   1. Lets the invoice and receipt columns of an expense be empty. Old
--      expenses keep the photos they were sent with.
--   2. Replaces submit_expense. The old version took two photo paths and
--      refused a cost without them. The new version takes only the report,
--      the amount and the reason. The rest of the rules stay the same: the
--      job must be mine, accepted and started; the amount and reason must be
--      valid; and the owner's limit decides approved or waiting.
--
-- Contract: docs/api-contract.md section 4.8 (updated in the same change).
-- The old photo storage rules (migration 20261126110000) are left in place,
-- so photos sent before this change can still be opened.
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. The photo columns may be empty now
-- -----------------------------------------------------------------------------
alter table public.expenses alter column invoice_path drop not null;
alter table public.expenses alter column receipt_path drop not null;


-- -----------------------------------------------------------------------------
-- 2. A new submit_expense without photos
-- -----------------------------------------------------------------------------
-- The old function had five inputs, so it is removed first. Postgres cannot
-- change the inputs of a function in place.
drop function public.submit_expense(text, numeric, text, text, text);

create function public.submit_expense(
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

  -- Under or at the limit: approved. Over it, or no limit: wait for the owner.
  select s.limit_amount into v_limit from public.expense_settings s;

  insert into public.expenses (
    report_id, technician_id, amount, reason, status,
    invoice_path, receipt_path, limit_at_submit
  )
  values (
    v_report.id, v_me, submit_expense.amount, v_reason,
    case
      when v_limit is not null and submit_expense.amount <= v_limit
        then 'approved'::public.expense_status
      else 'waiting'::public.expense_status
    end,
    null, null, v_limit
  )
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;

revoke all on function public.submit_expense(text, numeric, text) from public, anon;
grant execute on function public.submit_expense(text, numeric, text) to authenticated;
