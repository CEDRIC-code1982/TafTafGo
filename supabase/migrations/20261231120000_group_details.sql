-- Read function for the screen of a group: its name, its current members and the
-- invitation code to share with colleagues.
--
-- Like the other read functions, it runs as the caller (security invoker), so the
-- row level security policies of CARPOOL_GROUP, MEMBER, PROFILE and
-- INVITATION_CODE still decide what comes back: every current member reads the
-- code, and someone who does not belong to the group, or left it, gets no row.

-- One row, or none for a group the signed-in user does not currently belong to.
--
-- members: [{ member_id, first_name, member_role, is_me }], oldest membership
-- first. The first name is null once the member deleted their account.
--
-- invitation_code is the code that was not replaced, null when the group has none.
-- An expired code comes back too, with the date it stopped working: the app then
-- says so instead of showing nothing.
create function public.get_group_details(p_group_id uuid)
returns table (
  group_id uuid,
  group_name text,
  members jsonb,
  invitation_code text,
  invitation_expires_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    g.cpg_id,
    g.cpg_name,
    (
      select jsonb_agg(
        jsonb_build_object(
          'member_id', m.mbr_id,
          'first_name', p.prf_first_name,
          'member_role', m.mbr_role,
          'is_me', coalesce(m.mbr_user_id = (select auth.uid()), false)
        )
        order by m.mbr_joined_at, m.mbr_id
      )
      from public.member m
      left join public.profile p on p.prf_user_id = m.mbr_user_id
      where m.mbr_group_id = g.cpg_id
        and m.mbr_left_at is null
    ),
    c.icd_code,
    c.icd_expires_at
  from public.carpool_group g
  left join public.invitation_code c
    on c.icd_group_id = g.cpg_id
    and c.icd_revoked_at is null
  where g.cpg_id = p_group_id
    and exists (
      select 1
      from public.member mine
      where mine.mbr_group_id = g.cpg_id
        and mine.mbr_user_id = (select auth.uid())
        and mine.mbr_left_at is null
    );
$$;

revoke all on function public.get_group_details(uuid) from public, anon;
grant execute on function public.get_group_details(uuid) to authenticated;
