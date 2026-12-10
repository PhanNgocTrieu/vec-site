-- 006-finance T008: group names for finance forms (finance_group_options()). Fake accounts
-- (fake-data/seed/01-users.sql): staff …04 (Personnel, no groups.view), treasurer …05,
-- disabled …11.
begin;
select plan(5);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

update public.groups set archived_at = now() where name_en = 'Welcome Team';

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from public.groups), 0, 'Personnel cannot read groups');
select ok((select count(*) from public.finance_group_options()) > 0,
    'but get the names of groups in use for an expense request');
select is((select count(*)::int from public.finance_group_options() where name_en = 'Welcome Team'), 0,
    'archived groups are left out');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000011');
select throws_ok('select * from public.finance_group_options()', '42501', null,
    'a disabled account gets nothing');
reset role;
set local role anon;
select throws_ok('select * from public.finance_group_options()', '42501', null, 'anon gets nothing');

select * from finish();
rollback;
