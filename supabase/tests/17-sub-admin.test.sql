-- Sub-admin manages users but never a System admin (migration sub_admin).
-- Accounts: leader …03, staff …04, sysadmin …09 (System admin), invited …12, subadmin …14.
begin;
select plan(20);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- The seeded System admin was invited by staff …04 (removed below).
update public.profiles set invited_by = 'aaaaaaaa-0000-4000-8000-000000000004'
where id = 'aaaaaaaa-0000-4000-8000-000000000009';

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000014');

-- What a sub-admin does
select ok((select count(*) from public.profiles) > 1, 'reads every user');
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'Fake Edited', 'deacon', '{}')$$,
    'edits a user');
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'Fake Edited', 'deacon', array['sub_admin'])$$,
    'makes another sub-admin');
select lives_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000004')$$,
    'removes a user, even one who invited a System admin');
select is((select invited_by from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000009'),
    null, 'the System admin''s inviter is cleared');

-- Never above a System admin: through the functions
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000009', 'Fake System Admin', 'staff', '{}')$$,
    'VEC02', null, 'cannot take System admin away');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000009', 'Renamed', 'staff', array['system_admin'])$$,
    'VEC02', null, 'cannot rename a System admin');
select throws_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000009')$$,
    'VEC02', null, 'cannot remove a System admin');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'Fake Edited', 'deacon', array['system_admin'])$$,
    'VEC02', null, 'cannot make someone System admin');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000014', 'Fake Sub Admin', 'staff', array['sub_admin', 'system_admin'])$$,
    'VEC02', null, 'cannot make themselves System admin');

-- ... and through the tables
select throws_ok(
    $$insert into public.user_responsibilities (user_id, responsibility_code)
      values ('aaaaaaaa-0000-4000-8000-000000000014', 'system_admin')$$,
    'VEC02', null, 'cannot insert System admin');
select throws_ok(
    $$update public.user_responsibilities set responsibility_code = 'system_admin'
      where user_id = 'aaaaaaaa-0000-4000-8000-000000000014'$$,
    'VEC02', null, 'cannot turn sub-admin into System admin');
select throws_ok(
    $$delete from public.user_responsibilities where user_id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'VEC02', null, 'cannot delete a System admin''s responsibility');
select throws_ok(
    $$update public.profiles set position_code = 'leader' where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'VEC02', null, 'cannot update a System admin''s profile');
select throws_ok(
    $$insert into public.responsibility_permissions values ('sub_admin', 'users.manage_admins')$$,
    '42501', null, 'cannot give sub-admins the permission');

-- A System admin keeps full control
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000012', 'Fake Invited Leader', 'leader', array['system_admin'])$$,
    'System admin makes a System admin');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000014');
select throws_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000012')$$,
    'VEC02', null, 'a System admin who has not signed in yet is protected too');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000012')$$,
    'System admin removes a System admin');
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000014', 'Fake Sub Admin', 'staff', '{}')$$,
    'System admin takes sub-admin away');

-- A sub-admin does not count as the manager who must remain
select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000014', 'Fake Sub Admin', 'staff', array['sub_admin']);
reset role;
set constraints all immediate;
select throws_ok(
    $$delete from public.user_responsibilities
      where user_id = 'aaaaaaaa-0000-4000-8000-000000000009' and responsibility_code = 'system_admin'$$,
    'VEC01', null, 'the last System admin stays, even with a sub-admin');

select * from finish();
rollback;
