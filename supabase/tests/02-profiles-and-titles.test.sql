-- 001-foundation T009: profiles, user responsibilities, titles, user titles.
begin;
select plan(24);

-- Structure
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'user_responsibilities', 'user_responsibilities table exists');
select has_table('public', 'titles', 'titles table exists');
select has_table('public', 'user_titles', 'user_titles table exists');
select col_type_is('public', 'profiles', 'email', 'extensions', 'citext', 'profiles.email is citext');
select col_default_is('public', 'profiles', 'locale', 'en'::text, 'locale defaults to en');
select col_default_is('public', 'profiles', 'status', 'invited'::text, 'status defaults to invited');
select ok(
    (select bool_and(relrowsecurity) from pg_class
     where oid in ('public.profiles'::regclass, 'public.user_responsibilities'::regclass,
                   'public.titles'::regclass, 'public.user_titles'::regclass)),
    'RLS is enabled on all four tables'
);

-- Initial titles
select is((select count(*)::int from public.titles), 10, '10 titles');
select is(
    (select abbreviation_vi from public.titles where code = 'senior_pastor'),
    'MSQN',
    'Senior Pastor is abbreviated MSQN'
);
select is((select count(*)::int from public.titles where is_hidden), 0, 'no title is hidden initially');

-- Test data (inside this transaction only)
insert into auth.users (id, email) values
    ('11111111-1111-1111-1111-111111111111', 'profile-a@vision-fake.test'),
    ('22222222-2222-2222-2222-222222222222', 'profile-b@vision-fake.test');

insert into public.profiles (id, full_name, email, position_code) values
    ('11111111-1111-1111-1111-111111111111', 'Profile A', 'profile-a@vision-fake.test', 'leader');

select is(
    (select locale || '/' || status from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
    'en/invited',
    'new profile gets locale en and status invited'
);

-- Constraints
select throws_ok(
    $$insert into public.profiles (id, full_name, email, position_code, locale)
      values ('22222222-2222-2222-2222-222222222222', 'B', 'profile-b@vision-fake.test', 'staff', 'fr')$$,
    '23514', null, 'locale must be en or vi'
);
select throws_ok(
    $$insert into public.profiles (id, full_name, email, position_code, status)
      values ('22222222-2222-2222-2222-222222222222', 'B', 'profile-b@vision-fake.test', 'staff', 'banned')$$,
    '23514', null, 'status must be invited, active or disabled'
);
select throws_ok(
    $$insert into public.profiles (id, full_name, email, position_code)
      values ('22222222-2222-2222-2222-222222222222', 'B', 'PROFILE-A@vision-fake.test', 'staff')$$,
    '23505', null, 'email is unique, case-insensitive'
);
select throws_ok(
    $$insert into public.profiles (id, full_name, email, position_code)
      values ('22222222-2222-2222-2222-222222222222', 'B', 'profile-b@vision-fake.test', 'pastor')$$,
    '23503', null, 'position must exist'
);
select throws_ok(
    $$insert into public.user_responsibilities (user_id, responsibility_code)
      values ('11111111-1111-1111-1111-111111111111', 'cook')$$,
    '23503', null, 'responsibility must exist'
);

-- Titles: assigned ones cannot be deleted, unassigned ones can
insert into public.user_titles (user_id, title_id)
    select '11111111-1111-1111-1111-111111111111', id from public.titles where code = 'small_group_leader';

select throws_ok(
    $$delete from public.titles where code = 'small_group_leader'$$,
    '23503', null, 'an assigned title cannot be deleted'
);
select lives_ok(
    $$update public.titles set is_hidden = true where code = 'small_group_leader'$$,
    'an assigned title can be hidden'
);
select lives_ok(
    $$delete from public.titles where code = 'assistant_small_group_leader'$$,
    'an unassigned title can be deleted'
);

-- Deleting the auth user removes the profile and its assignments
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select is_empty(
    $$select 1 from public.user_titles where user_id = '11111111-1111-1111-1111-111111111111'$$,
    'user titles are removed with the user'
);

-- API roles: anon gets nothing; a signed-in user without a profile sees no profiles (policies: T012)
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is_empty('select * from public.profiles', 'signed-in user without a profile sees no profiles');
select is_empty('select * from public.user_titles', 'signed-in user without a profile sees no title assignments');
reset role;

select * from finish();
rollback;
