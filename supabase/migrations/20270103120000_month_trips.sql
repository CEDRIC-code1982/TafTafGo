-- The trips behind the balance of a member for one month: what they owe as a passenger,
-- what they are owed as a driver, and the detail trip by trip.

-- One row, for the caller in one of their groups, whether the month is open or closed.
-- Everything is read from the ledger, never computed again from the price of the trips:
-- the net cents are the ones of the balance of the month. A trip validated after its
-- month closed is booked in a later month: it is listed there, with the month it comes
-- from. The payments are not trips: they are left out, as they are from the balance.
--
-- An entry that was reversed is ignored, and so is its reversal. The participants of a
-- trip are those who paid a share, and the driver: an absent passenger is not counted.
-- A first name is null once its member deleted their account.
create function public.get_my_month_trips(p_group_id uuid, p_month date)
returns table (
  net_cents integer,
  passenger_cents integer,
  passenger_trip_count integer,
  driver_cents integer,
  driver_trip_count integer,
  trips jsonb
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_month date := date_trunc('month', p_month::timestamp)::date;
  v_stay_ids uuid[];
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not exists (
    select 1 from public.member m
      where m.mbr_group_id = p_group_id
        and m.mbr_user_id = v_user_id
        and m.mbr_left_at is null
  ) then
    raise exception 'NOT_MEMBER';
  end if;

  -- The caller may be several members of the group: one per stay.
  select array_agg(m.mbr_id) into v_stay_ids
    from public.member m
    where m.mbr_group_id = p_group_id and m.mbr_user_id = v_user_id;

  return query
    with share as (
      select
        e.lge_origin_id as trip_id,
        e.lge_debtor_id as passenger_id,
        e.lge_creditor_id as driver_id,
        e.lge_amount_cents as amount_cents,
        e.lge_concerned_month as concerned_month
      from public.ledger_entry e
      where e.lge_group_id = p_group_id
        and e.lge_month = v_month
        and e.lge_kind in ('TRIP_SHARE', 'ADJUSTMENT')
        and not exists (
          select 1 from public.ledger_entry r where r.lge_reversed_id = e.lge_id
        )
    ),
    booked as (
      select
        s.trip_id,
        s.driver_id,
        s.driver_id = any (v_stay_ids) as is_driver,
        count(*)::integer + 1 as participant_count,
        max(s.concerned_month) as concerned_month,
        coalesce(sum(s.amount_cents) filter (where s.driver_id = any (v_stay_ids)), 0)::integer
          as received_cents,
        coalesce(sum(s.amount_cents) filter (where s.passenger_id = any (v_stay_ids)), 0)::integer
          as paid_cents,
        jsonb_agg(pp.prf_first_name order by pp.prf_first_name, s.passenger_id)
          as passenger_first_names
      from share s
      join public.member p on p.mbr_id = s.passenger_id
      left join public.profile pp on pp.prf_user_id = p.mbr_user_id
      group by s.trip_id, s.driver_id
      having s.driver_id = any (v_stay_ids) or bool_or(s.passenger_id = any (v_stay_ids))
    )
    select
      coalesce(sum(b.received_cents - b.paid_cents), 0)::integer,
      coalesce(sum(b.paid_cents), 0)::integer,
      (count(*) filter (where not b.is_driver))::integer,
      coalesce(sum(b.received_cents), 0)::integer,
      (count(*) filter (where b.is_driver))::integer,
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'trip_id', b.trip_id,
            'date', t.trp_date,
            'is_driver', b.is_driver,
            'driver_first_name', dp.prf_first_name,
            'passenger_first_names', b.passenger_first_names,
            'price_cents', t.trp_price_cents,
            'participant_count', b.participant_count,
            'net_cents', b.received_cents - b.paid_cents,
            'concerned_month', b.concerned_month
          )
          order by t.trp_date desc, b.trip_id
        ),
        '[]'::jsonb
      )
    from booked b
    join public.trip t on t.trp_id = b.trip_id
    join public.member d on d.mbr_id = b.driver_id
    left join public.profile dp on dp.prf_user_id = d.mbr_user_id;
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function public.get_my_month_trips(uuid, date) from public, anon;
grant execute on function public.get_my_month_trips(uuid, date) to authenticated;
