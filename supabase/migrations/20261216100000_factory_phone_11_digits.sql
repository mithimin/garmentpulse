-- A factory's phone number must have exactly 11 digits (for example
-- 01712 345678). Spaces and dashes are allowed and not counted. Before this,
-- anything from 6 to 20 characters was accepted. Bangla digits are accepted too
-- and are saved as English digits.
--
-- Only create_factory changes. Factories that already exist keep their number.

create or replace function public.create_factory(factory_name text, location text, phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me       uuid := (select auth.uid());
  v_factory  text := btrim(coalesce(create_factory.factory_name, ''));
  v_location text := btrim(coalesce(create_factory.location, ''));
  v_phone    text := btrim(translate(coalesce(create_factory.phone, ''),
                                     '০১২৩৪৫৬৭৮৯', '0123456789'));
  v_profile  public.profiles;
  v_email    text;
  v_meta     jsonb;
  v_name     text;
  v_id       uuid;
begin
  if v_me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  perform public.refuse_banned();

  -- One at a time for the same person, so a double click cannot make two.
  perform pg_advisory_xact_lock(hashtext(v_me::text));

  select * into v_profile from public.profiles p where p.id = v_me;
  if v_profile.id is not null and v_profile.role <> 'owner' then
    raise exception 'NOT_ALLOWED';
  end if;

  if length(v_factory) not between 1 and 80
     or length(v_location) not between 1 and 200
     or v_phone !~ '^[0-9 -]{11,20}$'
     or length(regexp_replace(v_phone, '[^0-9]', '', 'g')) <> 11 then
    raise exception 'INVALID_INPUT';
  end if;

  -- One owner's factories need different names, or the menu could not tell them apart.
  if exists (
    select 1 from public.factory_members m
    join public.factories f on f.id = m.factory_id
    where m.profile_id = v_me and m.removed_at is null and lower(f.name) = lower(v_factory)
  ) then
    raise exception 'NAME_TAKEN';
  end if;

  if v_profile.id is null then
    select lower(btrim(u.email)), coalesce(u.raw_user_meta_data, '{}'::jsonb)
    into v_email, v_meta
    from auth.users u
    where u.id = v_me;

    v_name := btrim(coalesce(v_meta ->> 'display_name', ''));
    if v_email is null or length(v_name) not between 1 and 80 then
      raise exception 'INVALID_INPUT';
    end if;
  end if;

  -- A trigger gives the new factory its five part types.
  insert into public.factories (name, location, phone)
  values (v_factory, v_location, v_phone)
  returning id into v_id;

  if v_profile.id is null then
    -- A trigger writes the membership and makes this person the creator.
    insert into public.profiles (id, display_name, display_name_bn, email, role, factory_id)
    values (v_me, v_name, nullif(left(btrim(coalesce(v_meta ->> 'display_name_bn', '')), 80), ''),
            v_email, 'owner', v_id);
  else
    insert into public.factory_members (profile_id, factory_id, is_creator)
    values (v_me, v_id, true);
    update public.profiles p set factory_id = v_id where p.id = v_me;
  end if;

  return public.get_my_profile();
end;
$$;
