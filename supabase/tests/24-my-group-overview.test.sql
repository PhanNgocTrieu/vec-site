-- 004-members T031 (spec v1.5 US10, plan D30): my_group_overview(). Fake data: leader@ (…03)
-- leads Hải Châu (dddd…01, 4 current members); deacon@ (person …01, An) leads Sơn Trà
-- (dddd…02) and Media and Translation report to him; the Core Team Leader (person …06)
-- receives every small group; the fake Media account has no person record.
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role anon;
select throws_ok('select * from public.my_group_overview()', '42501', null, 'anon cannot call it');
reset role;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select results_eq(
    'select group_id::text, kind, relation, member_count from public.my_group_overview()',
    $$values ('dddddddd-0000-4000-8000-000000000001', 'small_group', 'lead', 4)$$,
    'a lead gets their group as PIC, with its current member count');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select set_eq(
    $$select coalesce(name_en, name_vi) || ':' || relation from public.my_group_overview()$$,
    array['Son Tra group (fake):lead', 'Media Team:care', 'Translation Team:care'],
    'Core Team: the group they lead (PIC) and the ministries reporting to them (Care)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select set_eq(
    $$select group_id::text || ':' || relation from public.my_group_overview()$$,
    array['dddddddd-0000-4000-8000-000000000001:care', 'dddddddd-0000-4000-8000-000000000002:care'],
    'Core Team Leader: every small group reporting to them (Care)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is_empty('select 1 from public.my_group_overview()', 'no person record: nothing');

-- PIC wins over Care: make Hải Châu report to the leader's own person record.
reset role;
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000003'
where id = 'dddddddd-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select results_eq(
    'select relation from public.my_group_overview()',
    $$values ('lead')$$,
    'a group that is both PIC and Care shows once, as PIC');

-- Archived groups and ended roles drop out.
reset role;
update public.group_members set ended_on = current_date
where group_id = 'dddddddd-0000-4000-8000-000000000002' and ended_on is null;
update public.groups set archived_at = now() where id = 'dddddddd-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select set_eq(
    $$select coalesce(name_en, name_vi) from public.my_group_overview()$$,
    array['Media Team', 'Translation Team'],
    'an archived group (and the ended lead role) drops out');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select is_empty(
    'select 1 from public.my_group_overview()',
    'Care drops archived groups too (Hải Châu now reports to its lead)');
reset role;

select ok(
    (select prosecdef from pg_proc where oid = 'public.my_group_overview()'::regprocedure),
    'security definer: users get their own groups only');

select * from finish();
rollback;
