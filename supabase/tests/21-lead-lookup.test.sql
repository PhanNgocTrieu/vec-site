-- 004-members T026 (spec 004 v1.3, plan D24): group leads and deputies look up names
-- across the church and view every group read-only, without contact details outside
-- their own groups.
-- Fake data (fake-data/seed): the leader@ account (…03) is Lê Hoàng Long, lead of the Hải
-- Châu group (dddd…01). Nguyễn Văn An (…01) is not in Hải Châu: he leads the Sơn Trà group
-- (dddd…02), members …08, …09, …15. His household is "Gia đình anh An (giả)", which Long
-- sees because Phạm Thị Hoa (in Hải Châu) lives there; the Smiths' household (cccc…02) has
-- nobody in Hải Châu.
begin;
select plan(14);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table expected on commit drop as
select (select count(*)::int from public.groups) as groups,
       'cccccccc-0000-4000-8000-000000000002'::uuid as other_household;
grant select on expected to authenticated;

-- anon ---------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.group_roster()', '42501', null, 'anon cannot call group_roster');
reset role;

-- Group lead (leader@, Long) ---------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');

select results_eq(
    $$select full_name, household_name from public.person_lookup('nguyen van an')
      where full_name = 'Nguyễn Văn An'$$,
    $$values ('Nguyễn Văn An', 'Gia đình anh An (giả)')$$,
    'a group lead finds someone outside their groups by name, with the household');
select is_empty(
    $$select 1 from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
    'but cannot read that person''s record (contact details, profile)');
select is_empty(
    $$select 1 from public.households where id = (select other_household from expected)$$,
    'nor a household with nobody in their groups');
select isnt_empty(
    $$select 1 from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000004'$$,
    'still reads the people of their own group');

select is((select count(*)::int from public.groups), (select groups from expected),
    'a group lead sees every group');
select set_eq(
    $$select person_id::text, role from public.group_roster('dddddddd-0000-4000-8000-000000000002')
      where ended_on is null$$,
    $$values ('bbbbbbbb-0000-4000-8000-000000000001', 'lead'),
             ('bbbbbbbb-0000-4000-8000-000000000008', 'member'),
             ('bbbbbbbb-0000-4000-8000-000000000009', 'member'),
             ('bbbbbbbb-0000-4000-8000-000000000015', 'member')$$,
    'group_roster: another group''s current members and roles');
select is(
    (select full_name from public.group_roster('dddddddd-0000-4000-8000-000000000002')
     where person_id = 'bbbbbbbb-0000-4000-8000-000000000001'),
    'Nguyễn Văn An',
    'group_roster: with names');
select ok(
    (select count(distinct group_id) >= 2 from public.group_roster()),
    'group_roster() without a group: every group');
select throws_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000002',
        'bbbbbbbb-0000-4000-8000-000000000004', 'member', current_date)$$,
    '42501', null, 'a group lead still cannot add people to another group');
update public.groups set description = 'Fake T026' where id = 'dddddddd-0000-4000-8000-000000000002';
reset role;
select is(
    (select description from public.groups where id = 'dddddddd-0000-4000-8000-000000000002'),
    null,
    'nor edit another group (RLS)');

-- Without groups.view -------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select throws_ok('select * from public.group_roster()', '42501', null, 'Media cannot call group_roster');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select throws_ok('select * from public.group_roster()', '42501', null,
    'Personnel without a responsibility cannot call group_roster');

-- The Treasurer keeps the lookup only ----------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is_empty(
    $$select 1 from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
    'the Treasurer (also a group lead) still cannot read records outside their group');
reset role;

select * from finish();
rollback;
