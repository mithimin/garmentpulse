-- =============================================================================
-- Migration 19: a limit for each part type, changed as often as the owner wants
-- =============================================================================
-- What this file does, in plain words:
--   1. PART TYPES. A fixed list of parts a repair cost can be for (Needles,
--      Motor belt, ...). The owner can add a part type. Nobody can delete one.
--   2. PART LIMITS. Every time the owner sets a limit for a part, a NEW row is
--      added (amount, when, who). Old rows are never changed or deleted, so the
--      full history stays. The newest row is the current limit.
--   3. ONE PART PER COST. A repair cost now has a part type. It is approved by
--      itself when its amount is at or under the current limit of its part.
--      Over the limit, or a part with no limit yet, it waits for the owner.
--   4. The old single limit (expense_settings from migration 16) is no longer used
--      when a cost is sent. Its functions still work, so nothing breaks, but the
--      apps should use the per-part functions.
--
-- Decided by Sakib on 2026-11-30. Contract: docs/api-contract.md section 4.8.
--
-- Changes to what the apps send and get:
--   * submit_expense has ONE NEW INPUT: part_type_id. The old 5-input version is
--     removed (only the apps built on 2026-11-26/27 used it; they are updated).
--   * Every Expense now has a `part_type` ({ id, name } or null for old costs).
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
--   * Row Level Security is on for every table. Both new tables are locked: the
--     apps read and write them only through functions.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Part types
-- -----------------------------------------------------------------------------
create table public.part_types (
  id          uuid primary key default gen_random_uuid(),
  -- The name a person sees, in English letters or Bangla. Unique, ignoring
  -- capital letters and spaces at the ends.
  name        text not null check (length(trim(name)) between 1 and 40),
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create unique index part_types_name_key on public.part_types (lower(trim(name)));

alter table public.part_types enable row level security;
revoke all on public.part_types from anon, authenticated;

-- The five parts the team agreed on. Added once; running this file again is safe.
insert into public.part_types (name) values
  ('Needles'), ('Motor belt'), ('Heating plate'), ('Heating wire'), ('Other parts')
on conflict do nothing;


-- -----------------------------------------------------------------------------
-- 2. Part limits (a history: one new row for every change)
-- -----------------------------------------------------------------------------
create table public.part_limits (
  id            uuid primary key default gen_random_uuid(),
  part_type_id  uuid not null references public.part_types (id),
  amount        numeric(12, 2) not null
                check (amount >= 0 and amount <= 10000000),
  set_by        uuid not null references public.profiles (id),
  set_at        timestamptz not null default now()
);

-- Fast lookup of the newest limit of one part.
create index part_limits_latest_idx on public.part_limits (part_type_id, set_at desc);

alter table public.part_limits enable row level security;
revoke all on public.part_limits from anon, authenticated;

-- Nobody may edit or delete a limit row. Only the owner's function adds rows.
-- (No update or delete rights are granted to anyone, so this holds by design.)


-- -----------------------------------------------------------------------------
-- 3. A repair cost has a part type
-- -----------------------------------------------------------------------------
-- Old costs (sent before this file) have no part type: they stay empty (null).
alter table public.expenses
  add column part_type_id uuid references public.part_types (id);

-- The limit that was used when the cost was sent (for the record).
-- Old costs keep the value they already have.


-- -----------------------------------------------------------------------------
-- 4. Helpers
-- -----------------------------------------------------------------------------
-- The current limit of one part, or null when no limit was ever set.
create function public.current_part_limit(p_part_type_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select l.amount
  from public.part_limits l
  where l.part_type_id = p_part_type_id
  order by l.set_at desc, l.id desc
  limit 1;
$$;

-- One part type in the shape of the contract, with its current limit.
create function public.part_type_json(p_part public.part_types)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_part.id,
    'name', p_part.name,
    'limit', (
      select jsonb_build_object(
        'amount', l.amount,
        'set_at', l.set_at,
        'set_by', public.person_json(l.set_by)
      )
      from public.part_limits l
      where l.part_type_id = p_part.id
      order by l.set_at desc, l.id desc
      limit 1
    )
  );
$$;


-- -----------------------------------------------------------------------------
-- 5. The Expense shape gets the part type
-- -----------------------------------------------------------------------------
-- Same as migration 18, plus `part_type` ({ id, name } or null).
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
-- 6. submit_expense with a part type -- technician
-- -----------------------------------------------------------------------------
-- The old 5-input version is removed. The new one adds part_type_id.
drop function if exists public.submit_expense(text, numeric, text, text, text);

create function public.submit_expense(
  report_id    text,
  part_type_id text,
  amount       numeric,
  reason       text,
  invoice_path text,
  receipt_path text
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
  v_invoice text;
  v_receipt text;
  v_pattern text;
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

  -- The photos: both named, different, and in MY folder.
  v_invoice := coalesce(submit_expense.invoice_path, '');
  v_receipt := coalesce(submit_expense.receipt_path, '');
  if trim(v_invoice) = '' or trim(v_receipt) = '' then
    raise exception 'RECEIPT_REQUIRED';
  end if;
  v_pattern := '^' || v_me::text || '/[A-Za-z0-9_-]{1,100}\.(jpg|jpeg|png)$';
  if v_invoice !~ v_pattern or v_receipt !~ v_pattern or v_invoice = v_receipt then
    raise exception 'INVALID_INPUT';
  end if;

  -- One technician sends one expense at a time.
  perform pg_advisory_xact_lock(hashtext('expense:' || v_me::text));

  -- A photo belongs to only one expense (as invoice OR as receipt).
  if exists (
    select 1 from public.expenses e
    where e.invoice_path in (v_invoice, v_receipt)
       or e.receipt_path in (v_invoice, v_receipt)
  ) then
    raise exception 'INVALID_INPUT';
  end if;

  -- Both photos must really have been uploaded. No receipt, no expense.
  if (
    select count(*) from storage.objects o
    where o.bucket_id = 'expense-photos' and o.name in (v_invoice, v_receipt)
  ) <> 2 then
    raise exception 'RECEIPT_REQUIRED';
  end if;

  -- The limit of THIS part. At or under it: approved. Over it, or no limit: waits.
  v_limit := public.current_part_limit(v_part.id);

  insert into public.expenses (
    report_id, technician_id, part_type_id, amount, reason, status,
    invoice_path, receipt_path, limit_at_submit
  )
  values (
    v_report.id, v_me, v_part.id, submit_expense.amount, v_reason,
    case
      when v_limit is not null and submit_expense.amount <= v_limit
        then 'approved'::public.expense_status
      else 'waiting'::public.expense_status
    end,
    v_invoice, v_receipt, v_limit
  )
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;


-- -----------------------------------------------------------------------------
-- 7. Part type functions -- technician, manager and owner may LIST; owner changes
-- -----------------------------------------------------------------------------
-- list_part_types() -- technician, manager, owner
create function public.list_part_types()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['technician', 'manager', 'owner']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(public.part_type_json(pt) order by pt.name),
      '[]'::jsonb
    )
    from public.part_types pt
  );
end;
$$;

-- add_part_type(name) -- owner
create function public.add_part_type(name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_part public.part_types;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  v_name := trim(coalesce(add_part_type.name, ''));
  if length(v_name) not between 1 and 40 then
    raise exception 'INVALID_INPUT';
  end if;

  begin
    insert into public.part_types (name, created_by)
    values (v_name, (select auth.uid()))
    returning * into v_part;
  exception when unique_violation then
    -- The same name (ignoring capitals) is already on the list.
    raise exception 'INVALID_INPUT';
  end;

  return public.part_type_json(v_part);
end;
$$;

-- set_part_limit(part_type_id, amount) -- owner. Adds a NEW row every time.
create function public.set_part_limit(part_type_id text, amount numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_part public.part_types;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  if not public.is_money(set_part_limit.amount) then
    raise exception 'INVALID_INPUT';
  end if;
  if public.try_uuid(set_part_limit.part_type_id) is null then
    raise exception 'INVALID_INPUT';
  end if;

  select * into v_part
  from public.part_types pt
  where pt.id = public.try_uuid(set_part_limit.part_type_id);
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  insert into public.part_limits (part_type_id, amount, set_by)
  values (v_part.id, set_part_limit.amount, (select auth.uid()));

  return public.part_type_json(v_part);
end;
$$;

-- get_part_limit_history(part_type_id) -- owner. Every limit ever set, newest first.
create function public.get_part_limit_history(part_type_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_part_id uuid;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  v_part_id := public.try_uuid(get_part_limit_history.part_type_id);
  if v_part_id is null
     or not exists (select 1 from public.part_types pt where pt.id = v_part_id) then
    raise exception 'NOT_FOUND';
  end if;

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'amount', l.amount,
          'set_at', l.set_at,
          'set_by', public.person_json(l.set_by)
        )
        order by l.set_at desc, l.id desc
      ),
      '[]'::jsonb
    )
    from public.part_limits l
    where l.part_type_id = v_part_id
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 8. Who may call them
-- -----------------------------------------------------------------------------
revoke all on function public.current_part_limit(uuid)            from public, anon, authenticated;
revoke all on function public.part_type_json(public.part_types)   from public, anon, authenticated;

revoke all on function public.submit_expense(text, text, numeric, text, text, text) from public, anon;
revoke all on function public.list_part_types()                  from public, anon;
revoke all on function public.add_part_type(text)                from public, anon;
revoke all on function public.set_part_limit(text, numeric)      from public, anon;
revoke all on function public.get_part_limit_history(text)       from public, anon;

grant execute on function public.submit_expense(text, text, numeric, text, text, text) to authenticated;
grant execute on function public.list_part_types()                  to authenticated;
grant execute on function public.add_part_type(text)                to authenticated;
grant execute on function public.set_part_limit(text, numeric)      to authenticated;
grant execute on function public.get_part_limit_history(text)       to authenticated;
