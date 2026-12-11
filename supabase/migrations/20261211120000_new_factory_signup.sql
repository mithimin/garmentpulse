-- =============================================================================
-- 20261211120000_new_factory_signup.sql
--
-- What this is for (task GP-68): a new factory can sign up by itself, and its
-- first person becomes its owner (docs/mvp.md section 3.1, api-contract 4.10).
--
--   1. Every factory now has a plan. "free" is the default, also for the factory
--      that already exists. Nothing is limited by the plan yet (that is GP-65).
--   2. The sign-up guard learns one more way in: no invite code, but a factory
--      name. The invite code way and the pre-approved way are unchanged.
--
-- Run it once, with the repo's scripts. It changes no existing row's data.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. The plan of a factory
-- -----------------------------------------------------------------------------
alter table public.factories
  add column plan text not null default 'free' check (plan in ('free', 'paid'));


-- -----------------------------------------------------------------------------
-- 2. The sign-up guard
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email    text := lower(trim(coalesce(new.email, '')));
  v_meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_code     text := upper(trim(coalesce(v_meta ->> 'invite_code', '')));
  v_name     text := trim(coalesce(v_meta ->> 'display_name', ''));
  v_name_bn  text := nullif(trim(coalesce(v_meta ->> 'display_name_bn', '')), '');
  v_approved public.approved_accounts;
  v_invite   public.invite_codes;
  v_factory      uuid;
  v_factory_name text := trim(coalesce(v_meta ->> 'factory_name', ''));
begin
  if v_email = '' then
    raise exception 'INVALID_INPUT';
  end if;

  -- Way 1: Sakib pre-approved this email. Role, name and Bangla name come
  -- from his list, never from what the person typed.
  select * into v_approved
  from public.approved_accounts a
  where a.email = v_email;

  if found then
    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (new.id, v_approved.display_name, v_approved.display_name_bn, v_email, v_approved.role,
            v_approved.factory_id);
    return new;
  end if;

  -- Way 2: a NEW factory. Only when no invite code was sent at all, so a wrong
  -- code can never turn into a new factory. The person becomes the owner of the
  -- factory made here, and can never name a factory that already exists.
  -- If anything below fails, the factory is undone together with the sign-up.
  if not (v_meta ? 'invite_code') and v_meta ? 'factory_name' then
    if length(v_factory_name) not between 1 and 80
       or length(v_name) not between 1 and 80
       or (v_name_bn is not null and length(v_name_bn) > 80) then
      raise exception 'INVALID_INPUT';
    end if;

    -- A trigger gives the new factory its five part types.
    insert into public.factories (name)
    values (v_factory_name)
    returning id into v_factory;

    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (new.id, v_name, v_name_bn, v_email, 'owner', v_factory);
    return new;
  end if;

  -- Way 3: a good invite code. Anything else is refused.
  if v_code !~ '^[A-HJ-NP-Z2-9]{10}$' then
    raise exception 'INVALID_CODE';
  end if;

  -- Lock the code row, so two people cannot use the same code at the same moment.
  select * into v_invite
  from public.invite_codes c
  where c.code = v_code
    and c.used_at is null
    and c.expires_at > now()
  for update;

  if not found then
    raise exception 'INVALID_CODE';
  end if;

  if length(v_name) not between 1 and 80 then
    raise exception 'INVALID_INPUT';
  end if;

  if v_name_bn is not null and length(v_name_bn) > 80 then
    raise exception 'INVALID_INPUT';
  end if;

  -- A worker code must carry a machine, and that machine must still be free.
  if v_invite.role = 'worker' then
    if v_invite.machine_id is null then
      raise exception 'INVALID_CODE';
    end if;
    if exists (
      select 1 from public.profiles p where p.machine_id = v_invite.machine_id
    ) then
      raise exception 'MACHINE_TAKEN';
    end if;
  end if;

  -- The role comes from the CODE, never from the person.
  insert into public.profiles (id, display_name, display_name_bn, email, role, machine_id, factory_id)
  values (
    new.id, v_name, v_name_bn, v_email, v_invite.role,
    case when v_invite.role = 'worker' then v_invite.machine_id end,
    v_invite.factory_id
  );

  update public.invite_codes
  set used_by = new.id, used_at = now()
  where id = v_invite.id;

  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 3. Write it in the notebook of run files
-- -----------------------------------------------------------------------------
insert into public.applied_migrations (name, note) values
  ('20261211120000_new_factory_signup.sql', 'this file')
on conflict (name) do nothing;

commit;
