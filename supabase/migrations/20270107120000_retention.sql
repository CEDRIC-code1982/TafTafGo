-- How long what is of no use any more is kept.
--
-- Rules enforced here, every night:
-- - an attempt at an invitation code is erased after 30 days;
-- - a planned day is erased once it is past for more than 7 days;
-- - an account never completed, with neither a first name nor a group, is deleted 30 days
--   after its creation.
--
-- Trips, amounts and transfers are not touched: the balances of the others depend on them.
-- Accounts that were completed and are not used any more are not touched either: they are
-- handled by hand, after a warning (see the README).
--
-- The comment of 20270101120000_my_week.sql, « No scheduled job cleans the table », does not
-- hold any more. Saving a day still removes the past days of its author at once.

-- ---------------------------------------------------------------------------
-- Old entries
-- ---------------------------------------------------------------------------

-- An attempt counts for 24 hours at most after the next one, and the wait looks at the last
-- 20 only (private.attempt_wait_seconds): after 30 days, none can still hold anyone back.
--
-- A planned day belongs to no time zone: the week of margin covers them all.
create function private.purge_old_entries(p_now timestamptz) returns void
language sql
volatile
set search_path = ''
as $$
  delete from private.join_attempt a where a.jat_created_at < p_now - interval '30 days';

  delete from public.day_plan d where d.dpl_date < (p_now at time zone 'UTC')::date - 7;
$$;

-- ---------------------------------------------------------------------------
-- Accounts never completed
-- ---------------------------------------------------------------------------

-- Someone typed an address and a code, then stopped there. Being a member counts as well as
-- having a name: nobody who shares trips is ever deleted here.
create function private.is_account_unfinished(p_user_id uuid, p_now timestamptz) returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
      select 1 from auth.users u
      where u.id = p_user_id and u.created_at < p_now - interval '30 days'
    )
    and not exists (select 1 from public.profile p where p.prf_user_id = p_user_id)
    and not exists (select 1 from public.member m where m.mbr_user_id = p_user_id);
$$;

-- One account at a time, through the only function that deletes one. An account that cannot
-- be deleted stays for the next night, and does not keep the others.
create function private.delete_unfinished_accounts(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_user_ids uuid[];
  v_user_id uuid;
begin
  v_user_ids := array(
    select u.id
      from auth.users u
      where private.is_account_unfinished(u.id, p_now)
      order by u.id
  );

  foreach v_user_id in array v_user_ids loop
    begin
      -- Whoever is completing their account right now holds this row: it is left alone.
      perform 1 from auth.users u where u.id = v_user_id for update skip locked;

      -- Looked at again once the row is held: the name may have been saved since the list
      -- was made.
      if found and private.is_account_unfinished(v_user_id, p_now) then
        perform private.delete_account(v_user_id);
      end if;
    exception
      when others then
        raise warning 'unfinished account % not deleted: %', v_user_id, sqlerrm;
    end;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

-- Supabase grants execute on every new function: the app does not call these ones.
revoke all on function
  private.purge_old_entries(timestamptz),
  private.is_account_unfinished(uuid, timestamptz),
  private.delete_unfinished_accounts(timestamptz)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Every night
-- ---------------------------------------------------------------------------

-- Separate jobs, so that an error in one does not stop the other. pg_cron counts in UTC: at
-- night in Paris, in summer and in winter, after the cleaning of the notifications.
select cron.schedule(
  'purge-old-entries', '30 2 * * *', $$ select private.purge_old_entries(now()) $$
);
select cron.schedule(
  'delete-unfinished-accounts', '40 2 * * *',
  $$ select private.delete_unfinished_accounts(now()) $$
);
