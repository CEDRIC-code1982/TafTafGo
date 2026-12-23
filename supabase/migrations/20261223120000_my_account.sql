-- Read functions for the signed-in user: their profile and the groups they belong to.
--
-- The app reads through these functions, as it writes through the others: its
-- service to the database only calls functions. They run as the caller (security
-- invoker), so the row level security policies of PROFILE, CARPOOL_GROUP and
-- MEMBER still decide what comes back.

-- The profile of the signed-in user: one row, or none while no first name was given.
create function public.get_my_profile()
returns table (first_name text)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.prf_first_name
  from public.profile p
  where p.prf_user_id = (select auth.uid());
$$;

-- The groups the signed-in user currently belongs to, oldest membership first,
-- with their role and the number of current members of each group.
create function public.list_my_groups()
returns table (group_id uuid, group_name text, member_role text, member_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    g.cpg_id,
    g.cpg_name,
    m.mbr_role,
    (
      select count(*)::integer
      from public.member other
      where other.mbr_group_id = g.cpg_id
        and other.mbr_left_at is null
    )
  from public.member m
  join public.carpool_group g on g.cpg_id = m.mbr_group_id
  where m.mbr_user_id = (select auth.uid())
    and m.mbr_left_at is null
  order by m.mbr_joined_at, g.cpg_id;
$$;

revoke all on function public.get_my_profile(), public.list_my_groups() from public, anon;
grant execute on function public.get_my_profile(), public.list_my_groups() to authenticated;
