-- The history of a group: every closed month from the one the caller first arrived in,
-- with their balance, how many trips made it, and the transfers of the whole group.

-- One row per closed month, for the caller in one of their groups, newest first. A
-- month is listed even without a trip or a transfer. list_my_closed_months keeps
-- giving what is left to settle, in every group: this one only looks back.
--
-- The history starts with the month of the first arrival of the caller, at the group's
-- time, whether or not they left and came back since. This is a choice of display, not
-- a protection: a member may read every row of their group.
--
-- The net cents are those of the balance of the month, payments left out, and the trips
-- are counted as list_my_open_months does: a trip validated after its month closed
-- counts in the month it is booked in, an entry that was reversed is ignored. The
-- transfers have the shape list_my_closed_months gives them. A first name is null once
-- its member deleted their account.
create function public.list_closed_month_history(p_group_id uuid)
returns table (
  month date,
  net_cents integer,
  trip_count integer,
  transfers jsonb
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_stay_ids uuid[];
  v_first_month date;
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
  select
    array_agg(m.mbr_id),
    date_trunc('month', min(m.mbr_joined_at at time zone g.cpg_time_zone))::date
    into v_stay_ids, v_first_month
    from public.member m
    join public.carpool_group g on g.cpg_id = m.mbr_group_id
    where m.mbr_group_id = p_group_id and m.mbr_user_id = v_user_id;

  return query
    with mine as (
      select s.mms_month as share_month, sum(s.mms_net_cents)::integer as cents
        from public.member_month_share s
        where s.mms_group_id = p_group_id and s.mms_member_id = any (v_stay_ids)
        group by s.mms_month
    ),
    booked as (
      select e.lge_month as booked_month, count(distinct e.lge_origin_id)::integer as trips
        from public.ledger_entry e
        where e.lge_group_id = p_group_id
          and e.lge_kind in ('TRIP_SHARE', 'ADJUSTMENT')
          and (e.lge_debtor_id = any (v_stay_ids) or e.lge_creditor_id = any (v_stay_ids))
          and not exists (
            select 1 from public.ledger_entry r where r.lge_reversed_id = e.lge_id
          )
        group by e.lge_month
    ),
    listed as (
      select
        t.trf_month as transfer_month,
        jsonb_agg(
          jsonb_build_object(
            'transfer_id', t.trf_id,
            'debtor', jsonb_build_object(
              'member_id', d.mbr_id,
              'first_name', dp.prf_first_name,
              'is_me', coalesce(d.mbr_user_id = v_user_id, false)
            ),
            'creditor', jsonb_build_object(
              'member_id', r.mbr_id,
              'first_name', rp.prf_first_name,
              'is_me', coalesce(r.mbr_user_id = v_user_id, false)
            ),
            'amount_cents', t.trf_amount_cents,
            'status', case
              when t.trf_confirmed_at is not null then 'CONFIRMED'
              when t.trf_declared_at is not null then 'DECLARED'
              else 'TO_PAY'
            end
          )
          order by t.trf_amount_cents desc, t.trf_id
        ) as items
      from public.transfer t
      join public.member d on d.mbr_id = t.trf_debtor_id
      join public.member r on r.mbr_id = t.trf_creditor_id
      left join public.profile dp on dp.prf_user_id = d.mbr_user_id
      left join public.profile rp on rp.prf_user_id = r.mbr_user_id
      where t.trf_group_id = p_group_id and t.trf_month >= v_first_month
      group by t.trf_month
    )
    select
      c.mcl_month,
      coalesce(mine.cents, 0),
      coalesce(booked.trips, 0),
      coalesce(listed.items, '[]'::jsonb)
    from public.month_closing c
    left join mine on mine.share_month = c.mcl_month
    left join booked on booked.booked_month = c.mcl_month
    left join listed on listed.transfer_month = c.mcl_month
    where c.mcl_group_id = p_group_id and c.mcl_month >= v_first_month
    order by c.mcl_month desc;
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function public.list_closed_month_history(uuid) from public, anon;
grant execute on function public.list_closed_month_history(uuid) to authenticated;
