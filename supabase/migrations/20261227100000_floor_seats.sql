-- supabase/migrations/20261227100000_floor_seats.sql
--
-- The phone's small floor map was guessing how big the floor is from the one broken
-- machine's seat (seat C8 drew only 3 rows of 8). A technician may not read the
-- machine list, so this adds one small function that gives ONLY the seat names used
-- on a floor: no machine names, no ids, no people. (docs/api-contract.md 4.2)

create function public.list_floor_seats(floor_number int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_role(array['technician', 'manager', 'owner']::public.user_role[]);

  return (
    select coalesce(jsonb_agg(m.seat order by m.seat), '[]'::jsonb)
    from public.machines m
    where m.factory_id = public.my_factory_id()
      and m.floor = list_floor_seats.floor_number
      and m.seat is not null
      and m.retired_at is null
  );
end;
$$;

revoke all on function public.list_floor_seats(int) from public, anon;
grant execute on function public.list_floor_seats(int) to authenticated;
