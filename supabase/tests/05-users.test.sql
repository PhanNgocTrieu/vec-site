-- Settings → Users: only System admin edits admin users (spec-structure.md 3.6).
-- Accounts: pastoral …01 (Head Unit), deacon …02, staff …04, sysadmin …09.
begin;
select plan(6);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000004', 'Fake', 'staff', '{}')$$,
    '42501', null, 'Head Unit does not edit users');
select is((select count(*)::int from public.profiles), 1, 'Head Unit reads only their own profile');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000004', '  Fake Renamed ',
                                       'deacon', array['system_admin'])$$,
    'System admin edits a user');
select is(
    (select row(full_name, position_code)::text from public.profiles
      where id = 'aaaaaaaa-0000-4000-8000-000000000004'),
    row('Fake Staff No Responsibility', 'deacon')::text,
    'position changed; the name stays the member''s');
select is(
    (select array_agg(responsibility_code) from public.user_responsibilities
      where user_id = 'aaaaaaaa-0000-4000-8000-000000000004'),
    array['system_admin'], 'responsibilities replaced');

reset role;
-- A confirmed email change in Supabase Auth reaches the profile.
update auth.users set email = 'staff-renamed@vision-fake.test'
where id = 'aaaaaaaa-0000-4000-8000-000000000004';
select is(
    (select email::text from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000004'),
    'staff-renamed@vision-fake.test', 'the profile follows the new sign-in email');

select * from finish();
rollback;
