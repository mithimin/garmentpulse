-- =============================================================================
-- 20261212130000_plan_payments.sql
--
-- What this is for: the database side of paying for the paid plan (the "safe
-- split" chosen on 2026-12-12). In plain words:
--
--   * A payment is a row in plan_payments. An owner can START one, and can see
--     the list of their factory's payments.
--   * A payment is WAITING until the server confirms it. Only the server (the
--     secret "service role" key, later the payment company's secure message)
--     can mark it paid or failed. No app can, so an owner can never switch the
--     plan to paid for free.
--   * When a payment is marked paid, the factory's plan becomes 'paid' and the
--     payment covers one month (interval '1 month', the same rule as
--     paidCoversUntil in packages/shared/src/plans.ts).
--   * No payment company is connected yet, so nothing marks a payment paid in the
--     real system today. The website does not start payments yet.
--
-- The price lives here (paid_plan_price), so an app cannot send its own amount.
-- plans.test.ts checks that this price is the same as the apps' test price.
--
-- Contract: docs/api-contract.md section 4.15. Never edit an old migration.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. The price, in one place: taka for one month (a TEST price, not final).
-- -----------------------------------------------------------------------------
create function public.paid_plan_price()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 5000;
$$;

-- -----------------------------------------------------------------------------
-- 2. The payments table. Locked: apps read it only through the functions below.
-- -----------------------------------------------------------------------------
create table public.plan_payments (
  id           uuid primary key default gen_random_uuid(),
  factory_id   uuid not null references public.factories (id),
  amount       integer not null check (amount > 0),
  currency     text not null default 'BDT' check (currency = 'BDT'),
  status       text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  paid_by      uuid not null references public.profiles (id),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  covers_until timestamptz,
  -- A paid payment covers a month; only a paid one does.
  check ((status = 'paid') = (covers_until is not null)),
  -- A waiting payment has no decision time yet; a decided one has.
  check ((status = 'pending') = (decided_at is null))
);

-- At most ONE waiting payment per factory, enforced by the database itself.
create unique index plan_payments_one_pending
  on public.plan_payments (factory_id)
  where status = 'pending';

create index plan_payments_factory_newest
  on public.plan_payments (factory_id, created_at desc);

alter table public.plan_payments enable row level security;
revoke all on public.plan_payments from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. One payment as the apps see it (the PlanPayment shape in api-contract.md).
-- -----------------------------------------------------------------------------
create function public.plan_payment_json(p public.plan_payments)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'amount', p.amount,
    'currency', p.currency,
    'status', p.status,
    'paid_by', public.person_json(p.paid_by),
    'created_at', p.created_at,
    'covers_until', p.covers_until
  );
$$;

-- -----------------------------------------------------------------------------
-- 4. Owner: start a payment. Returns the waiting one again if there is one.
-- -----------------------------------------------------------------------------
create function public.start_plan_payment()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_factory uuid;
  v_plan    text;
  v_row     public.plan_payments;
begin
  perform public.require_role(array['owner']::public.user_role[]);

  v_factory := public.my_factory_id();
  select f.plan into v_plan from public.factories f where f.id = v_factory;
  if v_plan is distinct from 'free' then
    raise exception 'ALREADY_ON_PAID_PLAN';
  end if;

  select * into v_row
  from public.plan_payments p
  where p.factory_id = v_factory and p.status = 'pending';

  if not found then
    insert into public.plan_payments (factory_id, amount, paid_by)
    values (v_factory, public.paid_plan_price(), (select auth.uid()))
    returning * into v_row;
  end if;

  return public.plan_payment_json(v_row);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Owner: the factory's payments, newest first.
-- -----------------------------------------------------------------------------
create function public.list_plan_payments()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['owner']::public.user_role[]);

  return (
    select coalesce(
      jsonb_agg(public.plan_payment_json(p) order by p.created_at desc),
      '[]'::jsonb
    )
    from public.plan_payments p
    where p.factory_id = public.my_factory_id()
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. SERVER ONLY: a payment went through. Changes the factory's plan.
--    Only the service role may run these. No app role has permission.
-- -----------------------------------------------------------------------------
create function public.mark_plan_payment_paid(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.plan_payments;
begin
  select * into v_row from public.plan_payments p where p.id = p_payment_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;

  update public.plan_payments p
     set status = 'paid',
         decided_at = now(),
         covers_until = now() + interval '1 month'
   where p.id = p_payment_id
  returning * into v_row;

  update public.factories f set plan = 'paid' where f.id = v_row.factory_id;

  return public.plan_payment_json(v_row);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. SERVER ONLY: a payment was refused. The plan does not change.
-- -----------------------------------------------------------------------------
create function public.mark_plan_payment_failed(p_payment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.plan_payments;
begin
  select * into v_row from public.plan_payments p where p.id = p_payment_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  if v_row.status <> 'pending' then
    raise exception 'INVALID_STATUS_CHANGE';
  end if;

  update public.plan_payments p
     set status = 'failed',
         decided_at = now()
   where p.id = p_payment_id
  returning * into v_row;

  return public.plan_payment_json(v_row);
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. Permissions. Helpers: nobody calls them directly. Owner functions: the
--    signed-in owner only (the role is checked inside). Marking: the server only.
-- -----------------------------------------------------------------------------
revoke all on function public.paid_plan_price()                       from public, anon, authenticated;
revoke all on function public.plan_payment_json(public.plan_payments) from public, anon, authenticated;

revoke all on function public.start_plan_payment()                    from public, anon;
revoke all on function public.list_plan_payments()                    from public, anon;
grant execute on function public.start_plan_payment()                 to authenticated;
grant execute on function public.list_plan_payments()                 to authenticated;

revoke all on function public.mark_plan_payment_paid(uuid)            from public, anon, authenticated;
revoke all on function public.mark_plan_payment_failed(uuid)          from public, anon, authenticated;
grant execute on function public.mark_plan_payment_paid(uuid)         to service_role;
grant execute on function public.mark_plan_payment_failed(uuid)       to service_role;

insert into public.applied_migrations (name, note) values
  ('20261212130000_plan_payments.sql', 'this file')
on conflict (name) do nothing;

commit;
