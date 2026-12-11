-- Every table exposed through the API (schema public) must enable row level
-- security and declare at least one policy: without them, any client holding
-- the publishable key could read or write every group's data.
begin;
create extension if not exists pgtap with schema extensions;

select plan(2);

select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'every public table has row level security enabled'
);

select is_empty(
  $$
    select t.tablename
    from pg_tables t
    where t.schemaname = 'public'
      and not exists (
        select 1 from pg_policies p
        where p.schemaname = t.schemaname and p.tablename = t.tablename
      )
  $$,
  'every public table has at least one policy'
);

select * from finish();
rollback;
