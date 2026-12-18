-- Members, departments and cell groups: Staff read, Head Unit / Core Team / System admin
-- write directly (no change requests). Changes to people go to the audit log.
-- Accounts: deacon …02 (Core Team), staff …04, sysadmin …09.
begin;
select plan(19);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- Staff: read only ----------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select ok((select count(*) from public.people) > 10, 'Staff reads every member');
select ok((select count(*) from public.groups) >= 6, 'Staff reads every group');
select throws_ok(
    $$insert into public.people (full_name, faith) values ('Fake Staff Add', 'believer')$$,
    '42501', null, 'Staff does not add members');
select is_empty(
    $$update public.people set note = 'x' where id = 'bbbbbbbb-0000-4000-8000-000000000001' returning id$$,
    'Staff does not edit members');
select is_empty(
    $$delete from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013' returning id$$,
    'Staff does not delete members');
select throws_ok(
    $$insert into public.groups (kind, name_en, name_vi) values ('small_group', 'Fake', 'Giả')$$,
    '42501', null, 'Staff does not add groups');
select throws_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-000000000001',
                                      'bbbbbbbb-0000-4000-8000-000000000015', 'member')$$,
    '42501', null, 'Staff does not change group members');
select is_empty(
    $$delete from public.groups where id = 'dddddddd-0000-4000-8000-000000000002' returning id$$,
    'Staff does not delete groups');

-- Core Team: full access ----------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.people (id, full_name, faith) values ('bbbbbbbb-0000-4000-8000-0000000000f1', 'Fake Core Add', 'believer')$$,
    'Core Team adds a member');
select isnt_empty(
    $$update public.people set note = 'Fake note' where id = 'bbbbbbbb-0000-4000-8000-0000000000f1' returning id$$,
    'Core Team edits a member directly');
-- Nobody reads the audit log in the admin area; the server checks it.
reset role;
select is(
    (select count(*)::int from audit.log
      where table_name = 'public.people' and record_id::text = 'bbbbbbbb-0000-4000-8000-0000000000f1'),
    2, 'both changes are in the audit log');
set local role authenticated;
select isnt_empty(
    $$delete from public.people where id = 'bbbbbbbb-0000-4000-8000-0000000000f1' returning id$$,
    'Core Team deletes a member');
select lives_ok(
    $$insert into public.groups (id, kind, name_en, name_vi, meeting_weekday, meeting_start, meeting_end)
      values ('dddddddd-0000-4000-8000-0000000000f1', 'small_group', 'Fake new group', 'Nhóm mới (giả)', 5, '19:00', '21:00')$$,
    'Core Team adds a cell group with its meeting time');
select lives_ok(
    $$select public.change_group_role('dddddddd-0000-4000-8000-0000000000f1',
                                      'bbbbbbbb-0000-4000-8000-000000000015', 'lead')$$,
    'Core Team gives someone a role');
-- No limit on how many groups a person joins.
select lives_ok(
    $$select public.change_group_role(g.id, 'bbbbbbbb-0000-4000-8000-000000000015', 'member')
        from public.groups g where g.kind = 'ministry'$$,
    'one person joins every department at once');

-- System admin: also full access.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select isnt_empty(
    $$update public.groups set description = 'Fake' where id = 'dddddddd-0000-4000-8000-0000000000f1' returning id$$,
    'System admin edits a group');


-- Deleting a group (Functions → Departments): only without any history.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$delete from public.groups where id = 'dddddddd-0000-4000-8000-0000000000f1'$$,
    '23503', null, 'a group with members (even past ones) is not deleted');
select lives_ok(
    $$insert into public.groups (id, kind, name_en, name_vi)
      values ('dddddddd-0000-4000-8000-0000000000f2', 'ministry', 'Fake empty department', 'Ban trống (giả)')$$,
    'Core Team adds a department');
select isnt_empty(
    $$delete from public.groups where id = 'dddddddd-0000-4000-8000-0000000000f2' returning id$$,
    'Core Team deletes a department that never had anyone');

select * from finish();
rollback;
