-- Checks added to the change and the cancellation of a trip.
--
-- Rules enforced here, in the database, whatever the client:
-- - a trip that has not left yet is not moved to a time already past;
-- - a driver cancels a trip knowing who is aboard: the cancellation is refused
--   when someone got in since the app named the passengers;
-- - a cancelled trip is read by its passengers only, from the tables as from
--   list_my_trips.

-- ---------------------------------------------------------------------------
-- Changing a trip
-- ---------------------------------------------------------------------------

-- The caller changes the trip they drive: its times, its seats, and its price
-- while nobody is aboard. Same signature as before: the grants of
-- 20261227120000_edit_trip.sql stay.
create or replace function public.update_trip(
  p_trip_id uuid,
  p_price_cents integer,
  p_seats integer,
  p_departure_time time,
  p_return_time time
) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trip;
  v_time_zone text;
  v_passenger_count integer;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  v_trip := private.lock_driven_trip(v_user_id, p_trip_id);

  if p_price_cents is null or p_price_cents not between 100 and 3000 then
    raise exception 'INVALID_TRIP_PRICE'
      using detail = 'a trip costs 100 to 3000 cents';
  end if;

  if p_seats is null or p_seats not between 1 and 8 then
    raise exception 'INVALID_SEATS'
      using detail = 'a trip offers 1 to 8 passenger seats';
  end if;

  if p_departure_time is null or p_return_time is null or p_return_time <= p_departure_time then
    raise exception 'INVALID_TRIP_TIMES'
      using detail = 'a trip comes back after it leaves, on the same day';
  end if;

  select g.cpg_time_zone into v_time_zone
    from public.carpool_group g
    where g.cpg_id = v_trip.trp_group_id;

  -- A departure already past would lock the trip at once: its driver could no
  -- longer correct nor cancel it.
  if v_trip.trp_date + p_departure_time <= now() at time zone v_time_zone then
    raise exception 'DEPARTURE_PAST'
      using detail = 'a trip is not moved to a time already past';
  end if;

  select count(*) into v_passenger_count
    from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id;

  if v_passenger_count > 0 and p_price_cents <> v_trip.trp_price_cents then
    raise exception 'PRICE_LOCKED'
      using detail = 'the price no longer changes once a passenger is aboard';
  end if;

  if p_seats < v_passenger_count then
    raise exception 'SEATS_TAKEN'
      using detail = 'a trip keeps a seat for each passenger aboard';
  end if;

  update public.trip t
    set trp_price_cents = p_price_cents,
        trp_seats = p_seats,
        trp_departure_time = p_departure_time,
        trp_return_time = p_return_time
    where t.trp_id = p_trip_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cancelling a trip
-- ---------------------------------------------------------------------------

drop function public.cancel_trip(uuid);

-- The caller cancels the trip they drive, naming the passengers they know of.
-- Someone else aboard refuses the cancellation; someone named who has left since
-- does not. The passengers stay on the trip, so that they read that it is
-- cancelled.
create function public.cancel_trip(p_trip_id uuid, p_passenger_ids uuid[]) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- The lock holds the joins back: nobody gets in between the check and the
  -- cancellation.
  perform private.lock_driven_trip(v_user_id, p_trip_id);

  -- array_position finds nobody in a null list, nor in a list holding a null:
  -- a comparison would let both through.
  if exists (
    select 1 from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id
      and array_position(p_passenger_ids, tm.tmb_member_id) is null
  ) then
    raise exception 'PASSENGER_JOINED'
      using detail = 'a passenger got in since the driver read who is aboard';
  end if;

  update public.trip t
    set trp_cancelled_at = now()
    where t.trp_id = p_trip_id;
end;
$$;

-- Supabase grants execute on every new public function to anon.
revoke all on function public.cancel_trip(uuid, uuid[]) from public, anon;
grant execute on function public.cancel_trip(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Reading a cancelled trip
-- ---------------------------------------------------------------------------

-- Whether the trip stands, or carries the caller although it is cancelled.
-- Security definer: policies of TRIP and TRIP_MEMBER reading each other's table
-- would recurse.
create function private.can_read_trip(p_trip_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip t
    where t.trp_id = p_trip_id
      and (
        t.trp_cancelled_at is null
        or exists (
          select 1 from public.trip_member tm
          join public.member m on m.mbr_id = tm.tmb_member_id
          where tm.tmb_trip_id = t.trp_id
            and m.mbr_user_id = (select auth.uid())
        )
      )
  );
$$;

revoke all on function private.can_read_trip(uuid) from public;
grant execute on function private.can_read_trip(uuid) to authenticated;

alter policy TRIP_SELECT_MEMBER on TRIP
  using (private.is_active_member(trp_group_id) and private.can_read_trip(trp_id));
alter policy TRIP_MEMBER_SELECT_MEMBER on TRIP_MEMBER
  using (private.is_active_member(tmb_group_id) and private.can_read_trip(tmb_trip_id));
