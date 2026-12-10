-- 004-members T019 (spec 001 v0.4, spec 004 v1.2, plan 11.2 and D15–D19, D23): the new
-- role model in the database. The per-account permission matrix is in 01 and 04.
-- Fake data (fake-data/seed): the deacon@ account (Core Team) is Nguyễn Văn An (…01); Media
-- and Translation report to him, Worship, Welcome and Treasury to Trần Thị Bích (…02), the
-- small groups to Võ Văn Dũng (…06, the coreleader@ account). The leader@ account is Lê
-- Hoàng Long (…03), lead of the Hải Châu group (dddd…01): deputy …11, members …04, …07.
begin;
select plan(46);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids on commit drop as
select
    (select id from public.groups where name_en = 'Media Team') as media,
    (select id from public.groups where name_en = 'Translation Team') as translation,
    (select id from public.groups where name_en = 'Worship Team') as worship,
    'dddddddd-0000-4000-8000-000000000001'::uuid as hai_chau,
    'dddddddd-0000-4000-8000-000000000002'::uuid as son_tra;
grant select on ids to authenticated;

-- Positions (D15) ----------------------------------------------------------------------------
select results_eq(
    $$select code, name_en, name_vi from public.positions order by sort_order$$,
    $$values ('pastoral_team', 'Head Unit', 'Head Unit'),
             ('core_team_leader', 'Core Team Leader', 'Core Team Leader'),
             ('deacon', 'Deacon / Core Team', 'Chấp sự / Core Team'),
             ('leader', 'Group lead / deputy', 'Trưởng/Phó nhóm'),
             ('staff', 'Personnel', 'Nhân sự')$$,
    'positions keep their codes and carry the new names');

-- anon -----------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select public.managed_group_ids()', '42501', null, 'anon cannot call managed_group_ids');
select throws_ok($$select public.my_group_role('dddddddd-0000-4000-8000-000000000001')$$, '42501', null,
    'anon cannot call my_group_role');
reset role;

-- Core Team (deacon@, An): the ministries that report to him -----------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select set_eq('select public.managed_group_ids()',
    $$select media from ids union all select translation from ids$$,
    'core team: manages the ministries that report to him, nothing else');
select lives_ok(
    $$select public.change_group_role((select media from ids), 'bbbbbbbb-0000-4000-8000-000000000015', 'member', '2026-12-01')$$,
    'core team adds a member to a ministry that reports to him');
select lives_ok(
    $$select public.change_group_role((select media from ids), 'bbbbbbbb-0000-4000-8000-000000000011', 'lead', '2026-12-01')$$,
    'core team appoints the lead of that ministry');
select lives_ok(
    $$update public.groups set description = 'Edited by the Core Team' where id = (select media from ids)$$,
    'core team edits that ministry');
select throws_ok(
    $$select public.change_group_role((select worship from ids), 'bbbbbbbb-0000-4000-8000-000000000015', 'member', '2026-12-01')$$,
    '42501', null, 'core team cannot change a ministry that reports to someone else');
select throws_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000015', 'member', '2026-12-01')$$,
    '42501', null, 'core team cannot change a small group');
select throws_ok(
    $$select public.change_group_role((select son_tra from ids), 'bbbbbbbb-0000-4000-8000-000000000007', 'member', '2026-12-01')$$,
    '42501', null, 'core team who leads a small group still cannot change it (no my_groups.access)');
select throws_ok(
    $$insert into public.group_members (group_id, person_id, role) values ((select worship from ids), 'bbbbbbbb-0000-4000-8000-000000000015', 'member')$$,
    '42501', null, 'core team cannot add members directly to another ministry');
-- Another ministry is out of reach: RLS filters the row, so these change nothing.
update public.groups set description = 'Not theirs' where id = (select worship from ids);
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000001' where id = (select worship from ids);
select throws_ok(
    $$update public.groups set reports_to_person_id = null where id = (select media from ids)$$,
    '42501', null, 'core team cannot change the reporting line of their own ministry');
select throws_ok(
    $$update public.groups set kind = 'small_group' where id = (select media from ids)$$,
    '42501', null, 'core team cannot change the kind of their own ministry');
select throws_ok(
    $$insert into public.groups (kind, name_en) values ('ministry', 'New ministry')$$,
    '42501', null, 'core team cannot add a group');
reset role;
select results_eq(
    $$select role from public.group_members
      where group_id = (select media from ids) and person_id = 'bbbbbbbb-0000-4000-8000-000000000011' order by started_on$$,
    $$values ('member'::text), ('lead'::text)$$,
    'the role change kept the history');
select is((select description from public.groups where id = (select worship from ids)), null,
    'core team: the update of another ministry changed nothing');
select is((select reports_to_person_id from public.groups where id = (select worship from ids)),
    'bbbbbbbb-0000-4000-8000-000000000002'::uuid,
    'core team cannot pull another ministry under themselves');
select is(
    (select actor_id from audit.log where table_name = 'public.group_members' order by id desc limit 1),
    'aaaaaaaa-0000-4000-8000-000000000002'::uuid,
    'the audit log names the Core Team member as the actor');

-- The scope follows the reporting line on the next call -----------------------------------------
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000001'
where id = (select worship from ids);
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select ok((select worship from ids) in (select public.managed_group_ids()),
    'core team: a ministry moved under him is his to edit at once');
reset role;
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000002'
where id = (select worship from ids);

-- A Core Team member with no linked person record edits nothing --------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000011');
reset role;
update public.profiles set status = 'active', disabled_at = null where id = 'aaaaaaaa-0000-4000-8000-000000000011';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000011');
select ok(public.has_permission('groups.manage_reporting'), 'a second Core Team account has groups.manage_reporting');
select is_empty('select public.managed_group_ids()', 'but with no person record it manages no group');
reset role;

-- Core Team Leader and Head Unit: every group ---------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select is(public.my_person_id(), 'bbbbbbbb-0000-4000-8000-000000000006'::uuid, 'core team leader: linked to Dũng');
select set_eq('select public.managed_group_ids()', 'select id from public.groups',
    'core team leader: manages every group');
select lives_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000004', 'deputy', '2026-12-01')$$,
    'core team leader changes roles in a small group');
-- Spec v1.5 (plan D31): changes to a record go through requests, even for the Core Team
-- Leader (details in 27-all-changes-by-request.test.sql).
select throws_ok(
    $$update public.people set other_name = 'Edited by the Core Team Leader' where id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'core team leader does not edit a record directly');
select lives_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000013', '{"other_name": "Asked by the Core Team Leader"}')$$,
    'core team leader sends a change request instead');
reset role;
select is((select other_name from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013'),
    null, 'the record waits for approval');
-- Back to the seed for the lead tests below.
delete from public.group_members where group_id = 'dddddddd-0000-4000-8000-000000000001'
    and person_id = 'bbbbbbbb-0000-4000-8000-000000000004' and role = 'deputy';
update public.group_members set ended_on = null where group_id = 'dddddddd-0000-4000-8000-000000000001'
    and person_id = 'bbbbbbbb-0000-4000-8000-000000000004' and role = 'member';

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select set_eq('select public.managed_group_ids()', 'select id from public.groups',
    'head unit: manages every group');
select throws_ok(
    $$update public.people set other_name = 'Edited by the Head Unit' where id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'head unit does not edit a record directly (plan D31)');
select throws_ok(
    $$insert into public.milestone_types (code, name_en, name_vi) values ('fake_type', 'Fake', 'Giả')$$,
    '42501', null, 'head unit cannot add milestone types (shared configuration, D23)');
reset role;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$insert into public.milestone_types (code, name_en, name_vi) values ('fake_type', 'Fake', 'Giả')$$,
    'the System admin adds milestone types (only them since plan D32)');
reset role;

-- Group lead (leader@, Long): plain members of his own group only (D19) ------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is(public.my_group_role('dddddddd-0000-4000-8000-000000000001'), 'lead', 'leader: lead of Hải Châu');
select is(public.my_group_role('dddddddd-0000-4000-8000-000000000002'), null, 'leader: no role in Sơn Trà');
select is_empty('select public.managed_group_ids()', 'leader: manages no group');
select lives_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000015', 'member', '2026-12-01')$$,
    'lead adds a member to his group');
select lives_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000007', null, '2026-12-01')$$,
    'lead removes a member from his group');
select throws_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000004', 'deputy', '2026-12-01')$$,
    '42501', null, 'lead cannot make a member deputy');
select throws_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000011', null, '2026-12-01')$$,
    '42501', null, 'lead cannot remove the deputy');
select throws_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000003', 'member', '2026-12-01')$$,
    '42501', null, 'lead cannot step down to member');
select throws_ok(
    $$select public.change_group_role((select son_tra from ids), 'bbbbbbbb-0000-4000-8000-000000000013', 'member', '2026-12-01')$$,
    '42501', null, 'lead cannot add members to another group');
select throws_ok(
    $$insert into public.group_members (group_id, person_id, role) values ((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000013', 'member')$$,
    '42501', null, 'lead cannot write group members directly');
reset role;
select results_eq(
    $$select person_id::text, role, ended_on from public.group_members
      where group_id = 'dddddddd-0000-4000-8000-000000000001'
        and person_id in ('bbbbbbbb-0000-4000-8000-000000000015', 'bbbbbbbb-0000-4000-8000-000000000007')
      order by person_id$$,
    $$values ('bbbbbbbb-0000-4000-8000-000000000007', 'member'::text, '2026-12-01'::date),
             ('bbbbbbbb-0000-4000-8000-000000000015', 'member'::text, null::date)$$,
    'the lead''s changes are saved with history');
select is(
    (select actor_id from audit.log where table_name = 'public.group_members' order by id desc limit 1),
    'aaaaaaaa-0000-4000-8000-000000000003'::uuid,
    'the audit log names the lead as the actor');

-- Deputy: views, does not edit. Link the treasurer account (Leader position) to deputy …11.
update public.people set profile_id = 'aaaaaaaa-0000-4000-8000-000000000005'
    where id = 'bbbbbbbb-0000-4000-8000-000000000011';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is(public.my_group_role('dddddddd-0000-4000-8000-000000000001'), 'deputy', 'deputy of Hải Châu');
select throws_ok(
    $$select public.change_group_role((select hai_chau from ids), 'bbbbbbbb-0000-4000-8000-000000000013', 'member', '2026-12-01')$$,
    '42501', null, 'deputy cannot add members');
reset role;

-- Media: nothing to manage ----------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is_empty('select public.managed_group_ids()', 'media: manages no group');
reset role;

select * from finish();
rollback;
