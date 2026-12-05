-- =============================================================================
-- Migration 20261207100000: a limit on chatbot questions (task GP-57)
-- =============================================================================
-- What this file does, in plain words:
--   The chatbot server asks an AI service, and the free plan of that service has
--   only so many questions. So each person may ask at most 20 questions an hour
--   and 60 a day. This file keeps a small list of WHEN each person asked (never
--   WHAT they asked) and one function that counts a question or refuses it.
--
--   For now only workers and technicians may use the chatbot.
--
-- Contract: docs/api-contract.md section 4.11.
--
-- Rules for this folder (see supabase/CLAUDE.md):
--   * Never edit an old migration. Add a NEW file for every change.
--   * Row Level Security is on for every table, and apps never write tables.
-- =============================================================================

create table public.assistant_usage (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  asked_at   timestamptz not null default clock_timestamp()
);

create index assistant_usage_person_idx on public.assistant_usage (profile_id, asked_at desc);

alter table public.assistant_usage enable row level security;
revoke all on public.assistant_usage from anon, authenticated;

create function public.use_assistant_quota()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me   uuid;
  v_hour int;
  v_day  int;
begin
  perform public.require_role(array['worker', 'technician']::public.user_role[]);
  v_me := (select auth.uid());

  -- One question at a time per person, so two quick taps cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtext('assistant:' || v_me::text));

  delete from public.assistant_usage u
  where u.profile_id = v_me and u.asked_at < clock_timestamp() - interval '1 day';

  select count(*) filter (where u.asked_at > clock_timestamp() - interval '1 hour'), count(*)
  into v_hour, v_day
  from public.assistant_usage u
  where u.profile_id = v_me;

  if v_hour >= 20 or v_day >= 60 then
    raise exception 'ASSISTANT_BUSY';
  end if;

  insert into public.assistant_usage (profile_id) values (v_me);
  return jsonb_build_object('left_this_hour', least(20 - v_hour, 60 - v_day) - 1);
end;
$$;

revoke all on function public.use_assistant_quota() from public, anon;
grant execute on function public.use_assistant_quota() to authenticated;

do $$
begin
  if to_regclass('public.applied_migrations') is not null then
    insert into public.applied_migrations (name, note) values
      ('20261207100000_assistant_quota.sql', 'this file')
    on conflict (name) do nothing;
  end if;
end;
$$;
