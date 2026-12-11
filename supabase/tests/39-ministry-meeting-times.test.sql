-- 004-members T038 (spec v1.6, plan D34): department meeting times and the same-time
-- warning. Fake data (fake-data/seed/04-groups.sql): person …11 is in Media, …14 in Media,
-- …12 in Worship. Accounts: secretary …06 (groups.manage).
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.grp(n text) returns uuid language sql as $$
    select id from public.groups where name_en = n;
$$;

-- The check constraints
select throws_ok(
    $$update public.groups set meeting_weekday = 6, meeting_start = '18:00', meeting_end = '20:00'
      where name_en = 'Hai Chau group (fake)'$$,
    '23514', null, 'a cell group has no meeting time here');
select throws_ok(
    $$update public.groups set meeting_weekday = 6, meeting_start = '18:00' where name_en = 'Media Team'$$,
    '23514', null, 'all three parts or none');
select throws_ok(
    $$update public.groups set meeting_weekday = 6, meeting_start = '18:00', meeting_end = '18:00'
      where name_en = 'Media Team'$$,
    '23514', null, 'the end must be after the start');
select throws_ok(
    $$update public.groups set meeting_weekday = 8, meeting_start = '18:00', meeting_end = '19:00'
      where name_en = 'Media Team'$$,
    '23514', null, 'the day is 1 to 7');

-- Media: Saturday 18:00–20:00. Worship: Saturday 19:00–21:00 (overlaps).
-- Welcome: Saturday 20:00–21:00 (only touches Media). Translation: Sunday 18:00–20:00.
update public.groups set meeting_weekday = 6, meeting_start = '18:00', meeting_end = '20:00' where name_en = 'Media Team';
update public.groups set meeting_weekday = 6, meeting_start = '19:00', meeting_end = '21:00' where name_en = 'Worship Team';
update public.groups set meeting_weekday = 6, meeting_start = '20:00', meeting_end = '21:00' where name_en = 'Welcome Team';
update public.groups set meeting_weekday = 7, meeting_start = '18:00', meeting_end = '20:00' where name_en = 'Translation Team';
select pass('a department takes a full meeting time');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select results_eq(
    $$select name_en, meeting_weekday::int, meeting_start::text, meeting_end::text
      from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000014', pg_temp.grp('Worship Team'))$$,
    $$values ('Media Team'::text, 6, '18:00:00'::text, '20:00:00'::text)$$,
    'joining Worship: Media meets at the same time');
select is_empty(
    $$select * from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000014', pg_temp.grp('Welcome Team'))$$,
    'times that only touch are no conflict');
select is_empty(
    $$select * from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000014', pg_temp.grp('Translation Team'))$$,
    'another day is no conflict');
select is_empty(
    $$select * from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000014', pg_temp.grp('Treasury Team'))$$,
    'a department with no meeting time is no conflict');
select is_empty(
    $$select * from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000014', pg_temp.grp('Hai Chau group (fake)'))$$,
    'a cell group is no conflict');
select is_empty(
    $$select * from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000012', pg_temp.grp('Worship Team'))$$,
    'someone already in the department gets no warning');

-- A warning only: the add still works.
select lives_ok(
    $$select public.change_group_role(pg_temp.grp('Worship Team'), 'bbbbbbbb-0000-4000-8000-000000000014', 'member')$$,
    'the person can still be added');

reset role;
set local role anon;
select throws_ok(
    $$select * from public.ministry_schedule_conflicts('bbbbbbbb-0000-4000-8000-000000000014', gen_random_uuid())$$,
    '42501', null, 'anon cannot call it');

select * from finish();
rollback;
