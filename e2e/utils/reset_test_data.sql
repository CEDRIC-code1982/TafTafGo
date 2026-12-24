-- Erases what the end-to-end tests created in the local database: the accounts
-- in @e2e.test and the groups that only they belong to. Anything else stays.
begin;

create temporary table E2E_USER on commit drop as
select id as EUS_ID
from auth.users
where email like '%@e2e.test';

create temporary table E2E_GROUP on commit drop as
select MBR_GROUP_ID as EGR_ID
from MEMBER
group by MBR_GROUP_ID
having bool_or(MBR_USER_ID in (select EUS_ID from E2E_USER))
  and not bool_or(MBR_USER_ID not in (select EUS_ID from E2E_USER));

delete from INVITATION_CODE where ICD_GROUP_ID in (select EGR_ID from E2E_GROUP);
delete from TRIP_MEMBER where TMB_GROUP_ID in (select EGR_ID from E2E_GROUP);
delete from TRIP where TRP_GROUP_ID in (select EGR_ID from E2E_GROUP);
delete from MEMBER where MBR_GROUP_ID in (select EGR_ID from E2E_GROUP);
delete from CARPOOL_GROUP where CPG_ID in (select EGR_ID from E2E_GROUP);

-- The profile, the weekly pattern and the join attempts go with the account.
delete from auth.users where id in (select EUS_ID from E2E_USER);

commit;
