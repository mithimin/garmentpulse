-- =============================================================================
-- Migration 20261224100000: questions and answers about a repair cost (GP-98)
-- =============================================================================
-- What this file does, in plain words:
--   The owner no longer rejects a repair cost that looks too high. The owner
--   asks a question about it, the manager answers, they can go back and forth,
--   and then the owner approves.
--     * a new table `expense_messages`: one row for every question or answer;
--     * list_expense_messages(expense_id)        manager and owner read them;
--     * send_expense_message(expense_id, body)   the owner asks; the manager
--                                                answers once a question exists;
--     * every Expense now says who wrote last (`last_message_from`);
--     * decide_expense only approves. Costs rejected before stay as they are.
--
-- Contract: docs/api-contract.md section 4.8.
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================

begin;


-- -----------------------------------------------------------------------------
-- 1. The messages
-- -----------------------------------------------------------------------------
alter table public.expenses
  add constraint expenses_id_factory_key unique (id, factory_id);

create table public.expense_messages (
  id          uuid primary key default gen_random_uuid(),
  factory_id  uuid not null default public.default_factory_id()
              references public.factories (id),
  expense_id  uuid not null,
  author_id   uuid not null,
  author_role public.user_role not null
              constraint expense_messages_who check (author_role in ('manager', 'owner')),
  body        text not null
              constraint expense_messages_length check (length(body) between 1 and 1000),
  -- The clock, not the start of the transaction: the order of messages matters.
  created_at  timestamptz not null default clock_timestamp(),
  constraint expense_messages_expense_same_factory
    foreign key (expense_id, factory_id)
    references public.expenses (id, factory_id) on delete cascade,
  -- Membership, not profile: an owner may be looking at another factory later.
  constraint expense_messages_author_same_factory
    foreign key (author_id, factory_id)
    references public.factory_members (profile_id, factory_id)
);

create index expense_messages_expense_idx
  on public.expense_messages (expense_id, created_at);
create index expense_messages_factory_idx
  on public.expense_messages (factory_id);

-- Locked: no app reads or writes this table. Only the functions below do.
alter table public.expense_messages enable row level security;
revoke all on public.expense_messages from anon, authenticated;


-- -----------------------------------------------------------------------------
-- 2. Every Expense says who wrote last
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
    'last_message_from', (
      select x.author_role
      from public.expense_messages x
      where x.expense_id = p_expense.id
      order by x.created_at desc, x.id desc
      limit 1
    ),
    'created_at', p_expense.created_at,
    'updated_at', p_expense.updated_at
  );
$$;


-- -----------------------------------------------------------------------------
-- 3. One message, in the shape of docs/api-contract.md section 3
-- -----------------------------------------------------------------------------
create function public.expense_message_json(p_message public.expense_messages)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_message.id,
    'expense_id', p_message.expense_id,
    'author', public.person_json(p_message.author_id),
    'author_role', p_message.author_role,
    'body', p_message.body,
    'created_at', p_message.created_at
  );
$$;

revoke all on function public.expense_message_json(public.expense_messages)
  from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- 4. list_expense_messages(expense_id) -- manager, owner
-- -----------------------------------------------------------------------------
create function public.list_expense_messages(expense_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  perform public.require_role(array['manager', 'owner']::public.user_role[]);

  select * into v_expense
  from public.expenses e
  where e.id = public.try_uuid(list_expense_messages.expense_id)
    and e.factory_id = public.my_factory_id();
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  return (
    select coalesce(
      jsonb_agg(public.expense_message_json(x) order by x.created_at, x.id),
      '[]'::jsonb
    )
    from public.expense_messages x
    where x.expense_id = v_expense.id
  );
end;
$$;


-- -----------------------------------------------------------------------------
-- 5. send_expense_message(expense_id, body) -- owner asks, manager answers
-- -----------------------------------------------------------------------------
create function public.send_expense_message(expense_id text, body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role    public.user_role;
  v_body    text;
  v_expense public.expenses;
  v_message public.expense_messages;
begin
  v_role := public.require_role(array['manager', 'owner']::public.user_role[]);

  v_body := btrim(coalesce(send_expense_message.body, ''), E' \t\r\n');
  if length(v_body) not between 1 and 1000 then
    raise exception 'INVALID_INPUT';
  end if;

  -- "for update": an approval and a message cannot slip past each other.
  select * into v_expense
  from public.expenses e
  where e.id = public.try_uuid(send_expense_message.expense_id)
    and e.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_expense.status <> 'waiting' then
    raise exception 'EXPENSE_ALREADY_DECIDED';
  end if;

  -- The manager only answers: the owner starts the conversation.
  if v_role = 'manager' and not exists (
    select 1 from public.expense_messages x where x.expense_id = v_expense.id
  ) then
    raise exception 'NOT_ALLOWED';
  end if;

  insert into public.expense_messages (factory_id, expense_id, author_id, author_role, body)
  values (v_expense.factory_id, v_expense.id, (select auth.uid()), v_role, v_body)
  returning * into v_message;

  -- Touch the cost, so live updates on `expenses` reach both screens.
  update public.expenses e set updated_at = now() where e.id = v_expense.id;

  return public.expense_message_json(v_message);
end;
$$;

revoke all on function public.list_expense_messages(text)      from public, anon;
revoke all on function public.send_expense_message(text, text) from public, anon;
grant execute on function public.list_expense_messages(text)      to authenticated;
grant execute on function public.send_expense_message(text, text) to authenticated;


-- -----------------------------------------------------------------------------
-- 6. decide_expense: the owner can only approve now
-- -----------------------------------------------------------------------------
-- Same name and inputs as before, so nothing breaks. `reason` is ignored.
-- Costs that were rejected earlier keep their status and their reason.
create or replace function public.decide_expense(
  expense_id text,
  decision   text,
  reason     text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expense public.expenses;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  if decide_expense.decision is distinct from 'approved' then
    raise exception 'INVALID_INPUT';
  end if;

  select * into v_expense
  from public.expenses e
  where e.id = public.try_uuid(decide_expense.expense_id)
    and e.factory_id = public.my_factory_id()
  for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_expense.status <> 'waiting' then
    raise exception 'EXPENSE_ALREADY_DECIDED';
  end if;

  update public.expenses e
  set status     = 'approved',
      decided_by = (select auth.uid()),
      decided_at = now()
  where e.id = v_expense.id
  returning * into v_expense;

  return public.expense_json(v_expense);
end;
$$;


insert into public.applied_migrations (name, note) values
  ('20261224100000_expense_questions.sql', 'this file')
on conflict (name) do nothing;

commit;
