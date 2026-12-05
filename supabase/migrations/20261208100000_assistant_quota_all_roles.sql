-- =============================================================================
-- Migration 20261208100000: the manager and the owner may use the chatbot (GP-56)
-- =============================================================================
-- What this file does, in plain words:
--   Before, only workers and technicians could ask the chatbot. Now the manager
--   and the owner may too. The limit stays the same for everybody: 20 questions
--   an hour and 60 a day.
--
-- Contract: docs/api-contract.md section 4.11.
-- =============================================================================

create or replace function public.use_assistant_quota()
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
  perform public.require_role(array['worker', 'technician', 'manager', 'owner']::public.user_role[]);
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

do $$
begin
  if to_regclass('public.applied_migrations') is not null then
    insert into public.applied_migrations (name, note) values
      ('20261208100000_assistant_quota_all_roles.sql', 'this file')
    on conflict (name) do nothing;
  end if;
end;
$$;
