-- 004-members T002: people, households, milestone types, milestones.
-- Who reads and writes what (plan 3.4), triggers (search text, version, household archive,
-- account link) and the audit trail. Fake data: fake-data/seed/03-members.sql (15 people).
begin;
select plan(56);

-- Structure --------------------------------------------------------------------------------
select has_table('public', 'people', 'people table exists');
select has_table('public', 'households', 'households table exists');
select has_table('public', 'milestone_types', 'milestone_types table exists');
select has_table('public', 'milestones', 'milestones table exists');
select is(
    (select count(*)::int from pg_class
     where oid in ('public.people'::regclass, 'public.households'::regclass,
                   'public.milestone_types'::regclass, 'public.milestones'::regclass)
       and relrowsecurity),
    4, 'RLS is on for all four tables');
select is((select count(*)::int from public.milestone_types), 7, '7 milestone types to start with');

-- Accent-free search text (spike S1) -------------------------------------------------------
select is(public.immutable_unaccent('Đặng Đức Đạt'), 'dang duc dat', 'đ/Đ and stacked accents removed');
select is(public.immutable_unaccent('ĂÂÊÔƠƯ ăâêôơư Ỹ'), 'aaeoou aaeoou y', 'every Vietnamese vowel loses its marks');
select is(public.immutable_unaccent(normalize('Nguyễn Văn Đạt', NFD)), 'nguyen van dat', 'decomposed text (phone keyboards) too');
select is(public.normalize_phone('+84 900 000 006'), '0900000006', '+84 becomes 0');
select is(public.normalize_phone('0900.000.009'), '0900000009', 'separators removed');
select is(public.normalize_phone('no digits'), null, 'no digits: null');
select is(
    (select search_text from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000009'),
    'dang duc dat 0900000009', 'search_text: name and phone digits, accent-free');
select is(
    (select search_text from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000001'),
    'nguyen van an andy an.nguyen@vision-fake.test 0900000001', 'search_text: name, other name, email, phone');

-- anon -------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.people', '42501', null, 'anon cannot read people');
select throws_ok('select * from public.households', '42501', null, 'anon cannot read households');
select throws_ok('select * from public.milestones', '42501', null, 'anon cannot read milestones');
select throws_ok('select * from public.milestone_types', '42501', null, 'anon cannot read milestone types');
reset role;

-- Readers: members.view sees everyone --------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select is((select count(*)::int from public.people), 15, 'pastoral: sees every person');
select is((select count(*)::int from public.households), 5, 'pastoral: sees every household');
select is((select count(*)::int from public.milestones), 8, 'pastoral: sees every milestone');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select is((select count(*)::int from public.people), 15, 'deacon: sees every person');
-- Nobody edits a record directly (plan D31): changes go through requests.
select throws_ok(
    $$update public.people set note = 'deacon was here' where id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'deacon cannot edit a person directly');
select throws_ok(
    $$insert into public.people (full_name, faith) values ('Fake Deacon Insert', 'believer')$$,
    '42501', null, 'deacon cannot add a person');
reset role;
select is((select note from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013'), null, 'deacon: update changed nothing');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select is((select count(*)::int from public.people), 15, 'sysadmin: sees every person');
reset role;

-- Leader: only the people of their group (details in 13-groups.test.sql) -----------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select is((select count(*)::int from public.people), 4, 'leader: sees the 4 people of the group they lead');
reset role;

-- No access: treasurer (lookup only), media, disabled ----------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select is((select count(*)::int from public.people), 0, 'treasurer: cannot read the people table');
select is((select count(*)::int from public.households), 0, 'treasurer: cannot read households');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select is((select count(*)::int from public.people), 0, 'media: sees nobody');
select is((select count(*)::int from public.milestones), 0, 'media: sees no milestones');
select is((select count(*)::int from public.milestone_types), 7, 'media: reads milestone types (not personal)');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select is((select count(*)::int from public.people), 0, 'disabled deacon: sees nobody');
reset role;

-- Secretary writes -----------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select lives_ok(
    $$insert into public.people (id, full_name, faith, phone)
      values ('bbbbbbbb-0000-4000-8000-000000000099', 'Fake Mới Thêm', 'non_believer', '0900 000 099')$$,
    'secretary adds a person');
select is(
    (select version from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000099'), 1,
    'a new person starts at version 1');
select throws_ok(
    $$update public.people set full_name = 'Fake Đã Sửa' where id = 'bbbbbbbb-0000-4000-8000-000000000099'$$,
    '42501', null, 'secretary adds people but does not edit them (plan D31)');
reset role;
-- Triggers, as an approved request would run them (no signed-in user).
set local request.jwt.claims = '{}';
update public.people set full_name = 'Fake Đã Sửa' , version = 42
    where id = 'bbbbbbbb-0000-4000-8000-000000000099';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select is(
    (select version from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000099'), 2,
    'version goes up by one and cannot be set by the client');
select is(
    (select search_text from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000099'),
    'fake da sua 0900000099', 'search_text follows the edit');
select throws_ok(
    $$delete from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000099'$$,
    '42501', null, 'nobody deletes a person through the API');
select throws_ok(
    $$update public.people set profile_id = 'aaaaaaaa-0000-4000-8000-000000000007'
      where id = 'bbbbbbbb-0000-4000-8000-000000000099'$$,
    '42501', null, 'secretary cannot link an admin account');
select throws_ok(
    $$insert into public.people (full_name, faith) values ('X', 'believer')$$,
    '23514', null, 'a name needs at least 2 characters');
select throws_ok(
    $$insert into public.people (full_name, faith, household_id)
      values ('Fake No Relation', 'believer', 'cccccccc-0000-4000-8000-000000000001')$$,
    '23514', null, 'a household member needs a relation');
select throws_ok(
    $$insert into public.milestones (person_id, type_code, occurred_on, precision)
      values ('bbbbbbbb-0000-4000-8000-000000000099', 'baptized', '2010-01-01', 'year')$$,
    '42501', null, 'secretary does not mark milestones (milestones.manage, plan D32)');
reset role;

-- Milestones are marked by the Head Unit (plan D32).
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(
    $$insert into public.milestones (person_id, type_code, occurred_on, precision)
      values ('bbbbbbbb-0000-4000-8000-000000000099', 'baptized', '2010-05-01', 'year')$$,
    '23514', null, 'a year-only date is stored as 1 January');
select lives_ok(
    $$insert into public.milestones (person_id, type_code, occurred_on, precision)
      values ('bbbbbbbb-0000-4000-8000-000000000099', 'baptized', '2010-01-01', 'year')$$,
    'head unit adds a year-only milestone');
reset role;

-- Household archive: Bích's household (Bích and Dũng) empties, then gets someone back
-- (as an approved request would change it).
set local request.jwt.claims = '{}';
update public.people set household_id = null, household_relation = null
    where id in ('bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000006');
select isnt(
    (select archived_at from public.households where id = 'cccccccc-0000-4000-8000-000000000002'), null,
    'a household with nobody left is archived');
update public.people set household_id = 'cccccccc-0000-4000-8000-000000000002', household_relation = 'head'
    where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is(
    (select archived_at from public.households where id = 'cccccccc-0000-4000-8000-000000000002'), null,
    'it is active again when someone joins');
select is(
    (select archived_at from public.households where id = 'cccccccc-0000-4000-8000-000000000001'), null,
    'other households are untouched');

-- System admin links an account (users.manage, T015: link_person_account) ----------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select lives_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000099', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    'sysadmin links an admin account to a person');
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000015', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    '23505', null, 'one account links to at most one person');
reset role;

-- Audit trail ----------------------------------------------------------------------------
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.people' and record_id = 'bbbbbbbb-0000-4000-8000-000000000099'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
    1, 'audit: the secretary''s insert of the new person');
select is(
    (select new_data ->> 'full_name' from audit.log
     where table_name = 'public.people' and record_id = 'bbbbbbbb-0000-4000-8000-000000000099'
       and action = 'update' and actor_id is null),
    'Fake Đã Sửa', 'audit: before and after are kept');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.milestones' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
    1, 'audit: milestones are logged');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.households' and record_id = 'cccccccc-0000-4000-8000-000000000002'
       and action = 'update'),
    2, 'audit: the household archive and un-archive are logged');

-- Permissions of 004 ------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select ok(public.has_permission('members.lookup'), 'treasurer has members.lookup');
select ok(not public.has_permission('members.view'), 'treasurer does not have members.view');
reset role;

select * from finish();
rollback;
