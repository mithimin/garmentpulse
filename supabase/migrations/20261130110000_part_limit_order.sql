-- =============================================================================
-- Migration 20: the newest part limit is always the one set last
-- =============================================================================
-- What this file fixes, in plain words:
--   Migration 19 found the "current" limit of a part by its time (set_at). That
--   time was now(), which is the moment the TRANSACTION started, not the moment
--   the row was added. Two changes in one transaction (as in the rules check) got
--   the same time, so which one counted as newest was random. Four checks failed.
--
-- The fix:
--   1. Every limit change gets a running number (change_no): 1, 2, 3 ... The
--      database hands them out itself, so the biggest number is the newest change.
--   2. set_at now records the real clock time of each change.
--   3. The three places that look for the newest limit order by change_no.
--
-- Nothing else changes: same function names, inputs, results, permissions and
-- error codes. ("create or replace" keeps the existing permissions.)
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
-- =============================================================================


alter table public.part_limits
  add column change_no bigint generated always as identity;

alter table public.part_limits
  alter column set_at set default clock_timestamp();

drop index if exists public.part_limits_latest_idx;
create index part_limits_latest_idx
  on public.part_limits (part_type_id, change_no desc);


-- The current limit of one part, or null when no limit was ever set.
create or replace function public.current_part_limit(p_part_type_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select l.amount
  from public.part_limits l
  where l.part_type_id = p_part_type_id
  order by l.change_no desc
  limit 1;
$$;


-- One part type in the shape of the contract, with its current limit.
create or replace function public.part_type_json(p_part public.part_types)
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
      order by l.change_no desc
      limit 1
    )
  );
$$;


-- Every limit ever set on one part, newest first -- owner.
create or replace function public.get_part_limit_history(part_type_id text)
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
        order by l.change_no desc
      ),
      '[]'::jsonb
    )
    from public.part_limits l
    where l.part_type_id = v_part_id
  );
end;
$$;
