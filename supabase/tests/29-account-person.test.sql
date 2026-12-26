-- Every admin account has a person record (migration account_person, spec decision 61).
-- Accounts: deacon …02 (Core Team, linked to Nguyễn Văn An), staff …04 and media …07 (only
-- the record created from the account), sysadmin …09, sub-admin …14.
begin;
select plan(28);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.add_account(n int, email text, name text) returns void language sql as $$
    insert into auth.users (id, instance_id, aud, role, email)
    values (('cccccccc-0000-4000-8000-0000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
            'authenticated', 'authenticated', email);
    insert into public.profiles (id, full_name, email, position_code)
    values (('cccccccc-0000-4000-8000-0000000000' || n)::uuid, name, email, 'staff');
$$;

select is((select count(*)::int from public.profiles a
           where not exists (select 1 from public.people p where p.profile_id = a.id)),
    0, 'every seeded account has a person');
select is((select count(*)::int from public.profiles a
           join public.people p on p.profile_id = a.id where p.full_name <> a.full_name),
    0, 'every account has the name of its person');

-- A new account without a member with its email.
select pg_temp.add_account(11, 'new-11@vision-fake.test', 'Fake New');
select is(
    (select row(full_name, email::text, faith, activity, from_account)::text from public.people
      where profile_id = 'cccccccc-0000-4000-8000-000000000011'),
    row('Fake New', 'new-11@vision-fake.test', 'believer', 'active', true)::text,
    'a person is created from the account');
select pg_temp.add_account(12, 'new-12@vision-fake.test', 'X');
select is((select full_name from public.people where profile_id = 'cccccccc-0000-4000-8000-000000000012'),
    'new-12@vision-fake.test', 'a one-letter name is too short for a person: the email stands in');

-- A new account with a member's email, in another letter case.
insert into public.people (id, full_name, email, faith) values
    ('dddddddd-0000-4000-8000-000000000013', 'Fake Member', 'Member-13@vision-fake.test', 'believer');
select pg_temp.add_account(13, 'member-13@vision-fake.test', 'Typed Name');
select is((select profile_id from public.people where id = 'dddddddd-0000-4000-8000-000000000013'),
    'cccccccc-0000-4000-8000-000000000013'::uuid, 'the member with the same email is linked');
select is((select full_name from public.profiles where id = 'cccccccc-0000-4000-8000-000000000013'),
    'Fake Member', 'the account takes the member''s name');
select is((select count(*)::int from public.people where email = 'member-13@vision-fake.test'),
    1, 'no second record');

-- A family sharing one email.
insert into public.people (id, full_name, email, faith) values
    ('dddddddd-0000-4000-8000-000000000014', 'Fake Chồng', 'family@vision-fake.test', 'believer'),
    ('dddddddd-0000-4000-8000-000000000015', 'Fake Vợ', 'family@vision-fake.test', 'believer');
select pg_temp.add_account(14, 'family@vision-fake.test', 'fake vo');
select is((select profile_id from public.people where id = 'dddddddd-0000-4000-8000-000000000015'),
    'cccccccc-0000-4000-8000-000000000014'::uuid, 'several with one email: the one with the name');
insert into public.people (full_name, email, faith) values
    ('Fake A', 'two@vision-fake.test', 'believer'), ('Fake B', 'two@vision-fake.test', 'believer');
select pg_temp.add_account(15, 'two@vision-fake.test', 'Someone');
select is((select from_account from public.people where profile_id = 'cccccccc-0000-4000-8000-000000000015'),
    true, 'several with one email and no such name: nobody is guessed');

-- The member arrives later (added by hand or imported).
update public.people set phone = '0900 111 011' where profile_id = 'cccccccc-0000-4000-8000-000000000011';
insert into public.people (id, full_name, email, birth_date, faith) values
    ('dddddddd-0000-4000-8000-000000000011', 'Fake Imported', 'new-11@vision-fake.test', '1990-01-01', 'believer');
select is(
    (select row(profile_id, phone, from_account)::text from public.people
      where id = 'dddddddd-0000-4000-8000-000000000011'),
    row('cccccccc-0000-4000-8000-000000000011'::uuid, '0900 111 011', false)::text,
    'the account moves to the member, blanks filled from the created record');
select is((select count(*)::int from public.people where email = 'new-11@vision-fake.test'),
    1, 'the created record is gone');
select is((select full_name from public.profiles where id = 'cccccccc-0000-4000-8000-000000000011'),
    'Fake Imported', 'and the account has the member''s name');

-- A member gets the account's email later; the created record is already a donor.
insert into public.people (id, full_name, faith) values
    ('dddddddd-0000-4000-8000-000000000012', 'Fake Later', 'believer');
insert into public.person_milestones (person_id, content)
select id, 'Fake milestone' from public.people where profile_id = 'cccccccc-0000-4000-8000-000000000012';
update public.people set email = 'new-12@vision-fake.test' where id = 'dddddddd-0000-4000-8000-000000000012';
select is((select profile_id from public.people where id = 'dddddddd-0000-4000-8000-000000000012'),
    'cccccccc-0000-4000-8000-000000000012'::uuid, 'adding the email to a member links the account');
select is((select row(profile_id is null, from_account)::text from public.people
            where full_name = 'new-12@vision-fake.test'),
    row(true, false)::text, 'a created record that is in use is kept, as an ordinary person');

-- A linked member's email is not taken over.
insert into public.people (id, full_name, email, faith) values
    ('dddddddd-0000-4000-8000-000000000016', 'Fake Double', 'member-13@vision-fake.test', 'believer');
select is((select profile_id from public.people where id = 'dddddddd-0000-4000-8000-000000000016'),
    null, 'an account with a real member stays there');

-- Names.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$update public.profiles set full_name = 'Fake Other' where id = 'aaaaaaaa-0000-4000-8000-000000000002'$$,
    'changing my account name is not an error');
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000002'),
    'Nguyễn Văn An', 'but it stays the member''s name');
-- Core Team renames the person of a System admin (no users. codes).
select lives_ok(
    $$update public.people set full_name = 'Fake Admin Renamed'
      where profile_id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'a member manager renames a System admin''s person');
select throws_ok($$select public.person_for_account('a@vision-fake.test', 'A')$$, '42501', null,
    'the helpers are not callable');
select throws_ok(
    $$select public.replace_account_person('dddddddd-0000-4000-8000-000000000012', 'dddddddd-0000-4000-8000-000000000016')$$,
    '42501', null, 'nor is moving an account');
reset role;
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000009'),
    'Fake Admin Renamed', 'the System admin''s account name follows');
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000014');
select throws_ok(
    $$update public.profiles set position_code = 'leader', full_name = 'Fake Admin Renamed'
      where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'VEC02', null, 'a sub-admin still cannot change a System admin');

-- By hand: link, then unlink.
select ok(exists (select 1 from public.unlinked_accounts() where id = 'aaaaaaaa-0000-4000-8000-000000000007'),
    'an account with only its created record is offered');
select lives_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    'it is linked to a member');
select lives_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', null)$$, 'and unlinked');
reset role;
set constraints all immediate;
select is((select row(count(*), bool_and(from_account), min(full_name))::text from public.people
            where profile_id = 'aaaaaaaa-0000-4000-8000-000000000007'),
    row(1::bigint, true, 'Ngô Quốc Bảo')::text, 'an unlinked account gets a record of its own');

-- Removing the account keeps the person.
delete from auth.users where id = 'cccccccc-0000-4000-8000-000000000013';
select is((select profile_id from public.people where id = 'dddddddd-0000-4000-8000-000000000013'),
    null, 'removing the account keeps the member');
select is((select count(*)::int from public.people where profile_id = 'cccccccc-0000-4000-8000-000000000013'),
    0, 'and creates nobody');

select * from finish();
rollback;
