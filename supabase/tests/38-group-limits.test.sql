-- 004-members T037 (spec v1.6, plan D33): one small group, at most two ministries, lead or
-- deputy of at most one ministry. Fake data (fake-data/seed/04-groups.sql): person …04 is a
-- member of Hải Châu, …11 deputy of Hải Châu and member of Media, …02 lead of Worship, …12
-- member of Worship, …13 a past member of Hải Châu. Accounts: secretary …06 (groups.manage),
-- leader …03 (lead of Hải Châu, person …03).
begin;
select plan(16);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.grp(n text) returns uuid language sql as $$
    select id from public.groups where name_en = n;
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');

-- Small groups
select throws_ok(
    $$select public.change_group_role(pg_temp.grp('Son Tra group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000004', 'member')$$,
    'P0001', 'group_limit_small_group', 'a second small group is refused');
select lives_ok(
    $$select public.change_group_role(pg_temp.grp('Son Tra group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000013', 'member')$$,
    'a past small group does not count');
select lives_ok(
    $$select public.change_group_role(pg_temp.grp('Hai Chau group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000004', null);
      select public.change_group_role(pg_temp.grp('Son Tra group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000004', 'member')$$,
    'leaving the old small group first lets them join another');

-- Ministries
select lives_ok(
    $$select public.change_group_role(pg_temp.grp('Welcome Team'), 'bbbbbbbb-0000-4000-8000-000000000011', 'member')$$,
    'a second ministry is allowed');
select throws_ok(
    $$select public.change_group_role(pg_temp.grp('Translation Team'), 'bbbbbbbb-0000-4000-8000-000000000011', 'member')$$,
    'P0001', 'group_limit_ministry', 'a third ministry is refused');
select throws_ok(
    $$select public.change_group_role(pg_temp.grp('Welcome Team'), 'bbbbbbbb-0000-4000-8000-000000000002', 'deputy')$$,
    'P0001', 'group_limit_ministry_lead', 'lead or deputy of a second ministry is refused');
select lives_ok(
    $$select public.change_group_role(pg_temp.grp('Media Team'), 'bbbbbbbb-0000-4000-8000-000000000002', 'member')$$,
    'but a plain member of a second ministry is fine');
select lives_ok(
    $$select public.change_group_role(pg_temp.grp('Worship Team'), 'bbbbbbbb-0000-4000-8000-000000000012', 'deputy')$$,
    'changing a role inside the same group is not limited');

-- A group lead adding someone through "My cell groups" meets the same rule.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$select public.change_group_role(pg_temp.grp('Hai Chau group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000008', 'member')$$,
    'P0001', 'group_limit_small_group', 'a group lead cannot add someone from another small group');

-- The helpers are not for API callers.
select throws_ok(
    $$select public.current_groups_of_kind('bbbbbbbb-0000-4000-8000-000000000004', 'small_group', gen_random_uuid(), false)$$,
    '42501', null, 'API users cannot call the helper');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select lives_ok(
    $$select public.check_group_limits(pg_temp.grp('Son Tra group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000004', 'member')$$,
    'someone who cannot edit the group learns nothing from the check');

-- The detail names the group in the way, in both languages.
reset role;
select is(
    public.current_groups_of_kind('bbbbbbbb-0000-4000-8000-000000000009', 'small_group', gen_random_uuid(), false),
    '[{"nameEn": "Son Tra group (fake)", "nameVi": "Nhóm Sơn Trà (giả)"}]'::jsonb,
    'the detail lists the current small group with both names');

-- Rows from before the rule: left alone, listed for the Secretary.
alter table public.group_members disable trigger limit_group_members;
insert into public.group_members (group_id, person_id, role)
values (pg_temp.grp('Son Tra group (fake)'), 'bbbbbbbb-0000-4000-8000-000000000007', 'member');
alter table public.group_members enable trigger limit_group_members;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is(
    (select count(*)::int from public.group_limit_violations()
     where person_id = 'bbbbbbbb-0000-4000-8000-000000000007' and rule = 'small_group'),
    1, 'the Secretary sees someone in two small groups');
select is(
    (select jsonb_array_length(groups) from public.group_limit_violations()
     where person_id = 'bbbbbbbb-0000-4000-8000-000000000007'),
    2, 'with both groups named');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok('select * from public.group_limit_violations()', '42501', null,
    'a group lead cannot list them');
reset role;
set local role anon;
select throws_ok('select * from public.group_limit_violations()', '42501', null, 'anon cannot list them');

select * from finish();
rollback;
