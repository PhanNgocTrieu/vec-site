-- 004-members T003: groups, group members with history, and the Leader scope (spike S5).
-- Fake data: fake-data/seed/04-groups.sql. The Leader (leader@, person ...03) leads the
-- Hải Châu group: current members ...03, ...11 (deputy), ...04, ...07; ...13 left in 2026.
begin;
select plan(48);

-- Structure --------------------------------------------------------------------------------
select has_table('public', 'groups', 'groups table exists');
select has_table('public', 'group_members', 'group_members table exists');
select is(
    (select count(*)::int from pg_class
     where oid in ('public.groups'::regclass, 'public.group_members'::regclass) and relrowsecurity),
    2, 'RLS is on for both tables');
select set_eq(
    $$select name_en from public.groups where kind = 'ministry'$$,
    array['Media Team', 'Worship Team', 'Welcome Team', 'Translation Team', 'Treasury Team'],
    'the five ministries exist');

-- anon -------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.groups', '42501', null, 'anon cannot read groups');
select throws_ok('select * from public.group_members', '42501', null, 'anon cannot read group members');
select throws_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000015', 'member')$$,
    '42501', null, 'anon cannot change group roles');
reset role;

-- Leader: only the group they lead ---------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select is(public.my_person_id(), 'bbbbbbbb-0000-4000-8000-000000000003'::uuid, 'leader: linked person record');
select set_eq(
    'select public.led_group_ids()',
    array['dddddddd-0000-4000-8000-000000000001'::uuid],
    'leader: leads the Hải Châu group only');
select set_eq(
    'select id from public.people',
    array['bbbbbbbb-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000011',
          'bbbbbbbb-0000-4000-8000-000000000004', 'bbbbbbbb-0000-4000-8000-000000000007']::uuid[],
    'leader: sees the current members of their group, nobody else');
select ok(
    not public.can_view_person('bbbbbbbb-0000-4000-8000-000000000013'),
    'leader: a past member is out of scope');
select ok(
    not public.can_view_person('bbbbbbbb-0000-4000-8000-000000000009'),
    'leader: a member of another group is out of scope');
select set_eq(
    'select id from public.households',
    array['cccccccc-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-000000000003']::uuid[],
    'leader: sees the households of people in scope');
select is((select count(*)::int from public.milestones), 2, 'leader: sees the milestones of people in scope');
-- Since 004 T026 (plan D24) group leads view every group read-only (groups.view).
select is((select count(*)::int from public.groups), 7, 'leader: sees every group (read-only, T026)');
select is((select count(*)::int from public.group_members), 13, 'leader: sees every group''s members and history');
select throws_ok(
    $$insert into public.group_members (group_id, person_id, role)
      values ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000015', 'member')$$,
    '42501', null, 'leader cannot add members directly');
select throws_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000015', 'deputy')$$,
    '42501', null, 'leader cannot appoint a deputy (adding plain members: 20-role-model)');
update public.groups set description = 'leader was here' where id = 'dddddddd-0000-4000-8000-000000000001';
reset role;
select is(
    (select description from public.groups where id = 'dddddddd-0000-4000-8000-000000000001'), null,
    'leader: update of the group changed nothing');

-- Leader without a person record (spike S5): the treasurer account is a Leader -----------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select ok(public.has_permission('members.view_led'), 'treasurer account has members.view_led (Leader)');
select is(public.my_person_id(), null, 'no linked person record');
select is((select count(*)::int from public.people), 0, 'S5: a Leader with no person record sees nobody');
select is((select count(*)::int from public.groups), 7, 'S5: but still views every group (groups.view, T026)');
reset role;

-- A deputy has the same scope: link the treasurer account to the deputy's record --------
update public.people set profile_id = 'aaaaaaaa-0000-4000-8000-000000000005'
    where id = 'bbbbbbbb-0000-4000-8000-000000000011';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select is((select count(*)::int from public.people), 4, 'deputy: sees the group''s current members');
reset role;
update public.people set profile_id = null where id = 'bbbbbbbb-0000-4000-8000-000000000011';

-- Other readers ----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select is((select count(*)::int from public.groups), 7, 'pastoral: sees every group');
select is((select count(*)::int from public.group_members), 13, 'pastoral: sees every membership');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select is((select count(*)::int from public.groups), 0, 'media: sees no groups');
select is((select count(*)::int from public.group_members), 0, 'media: sees no memberships');
reset role;

-- Secretary manages groups (groups.manage) -------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select is((select count(*)::int from public.groups), 7, 'secretary: sees every group');
select lives_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001',
        'bbbbbbbb-0000-4000-8000-000000000007', 'deputy', '2026-12-01')$$,
    'secretary makes a member deputy');
select results_eq(
    $$select role, started_on, ended_on from public.group_members
      where group_id = 'dddddddd-0000-4000-8000-000000000001'
        and person_id = 'bbbbbbbb-0000-4000-8000-000000000007' order by started_on$$,
    $$values ('member'::text, '2026-02-01'::date, '2026-12-01'::date),
             ('deputy'::text, '2026-12-01'::date, null::date)$$,
    'changing role keeps the old row as history');
select lives_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001',
        'bbbbbbbb-0000-4000-8000-000000000007', 'deputy', '2026-12-05')$$,
    'the same role again is accepted');
select is(
    (select count(*)::int from public.group_members
     where group_id = 'dddddddd-0000-4000-8000-000000000001'
       and person_id = 'bbbbbbbb-0000-4000-8000-000000000007'),
    2, 'and adds no row');
select throws_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001',
        'bbbbbbbb-0000-4000-8000-000000000004', 'deputy', '2024-01-01')$$,
    '22007', null, 'a change dated before the current role started is refused');
select throws_ok(
    $$insert into public.group_members (group_id, person_id, role)
      values ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000004', 'member')$$,
    '23505', null, 'one current row per person and group');
select lives_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001',
        'bbbbbbbb-0000-4000-8000-000000000003', null, '2026-12-06')$$,
    'secretary removes the leader from their group');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select is((select count(*)::int from public.people), 0, 'leader: after leaving the group, sees nobody');
select is((select count(*)::int from public.groups), 7, 'leader: still views every group read-only (T026)');
reset role;

-- Archived groups --------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select throws_ok(
    $$update public.groups set archived_at = now() where id = 'dddddddd-0000-4000-8000-000000000001'$$,
    '23514', null, 'a group with current members cannot be archived');
select lives_ok(
    $$insert into public.groups (id, kind, name_vi)
      values ('dddddddd-0000-4000-8000-000000000099', 'small_group', 'Nhóm Mới (giả)')$$,
    'secretary adds a group');
select throws_ok(
    $$insert into public.groups (kind, name_en, name_vi) values ('small_group', ' ', null)$$,
    '23514', null, 'a group needs a name');
select lives_ok(
    $$update public.groups set archived_at = now() where id = 'dddddddd-0000-4000-8000-000000000099'$$,
    'an empty group can be archived');
select throws_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000099',
        'bbbbbbbb-0000-4000-8000-000000000015', 'member')$$,
    '23514', null, 'an archived group takes no new members');
select throws_ok(
    $$delete from public.group_members where group_id = 'dddddddd-0000-4000-8000-000000000002'$$,
    '42501', null, 'nobody deletes memberships (history stays)');
select throws_ok(
    $$delete from public.groups where id = 'dddddddd-0000-4000-8000-000000000099'$$,
    '42501', null, 'nobody deletes groups (archive instead)');
reset role;

-- Audit trail ----------------------------------------------------------------------------
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.group_members' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
    3, 'audit: role change (end + start) and the leader leaving (end), under the secretary');
select is(
    (select old_data ->> 'role' from audit.log
     where table_name = 'public.group_members' and action = 'update'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'
       and old_data ->> 'person_id' = 'bbbbbbbb-0000-4000-8000-000000000007'),
    'member', 'audit: before and after are kept');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.groups' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
    2, 'audit: the new group and its archive are logged');

select * from finish();
rollback;
