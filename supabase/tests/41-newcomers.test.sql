-- 005-attendance-events T002 (plan D7–D9): the Secretary's Sunday counts, newcomers, and
-- erasing on request. Accounts: secretary …06, leader …03 (leads Hai Chau, dddd…01),
-- staff …04 (Personnel), deacon …02, system admin …09 (members.erase).
begin;
select plan(24);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.p(n int) returns uuid language sql as $$
    select ('bbbbbbbb-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.sunday() returns date language sql as $$
    select public.attendance_today() - (extract(isodow from public.attendance_today())::int % 7);
$$;

update public.attendance_settings set start_date = public.attendance_today() - 60;

set local role authenticated;

-- The lead marks two members of Hai Chau at the Sunday service.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), true);
select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(7), true);

select throws_ok(
    $$select * from public.save_sunday_count(pg_temp.sunday(), 50, 0, null)$$,
    '42501', null, 'a group lead does not record the head count');

-- Head count (D7)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is(
    (select row(version, marked_total)::text from public.save_sunday_count(pg_temp.sunday(), 1, 0, null)),
    '(2,2)', 'the Secretary saves the head count; the small-group total comes back to warn about');
select is(
    (select head_count from public.meetings where kind = 'sunday' and meeting_date = pg_temp.sunday()),
    1, 'a head count smaller than the rolls is still saved');
select throws_ok(
    $$select * from public.save_sunday_count(pg_temp.sunday(), 60, 0, 1)$$,
    '40001', null, 'a form opened before the last save is refused');
select is(
    (select version from public.save_sunday_count(pg_temp.sunday(), 60, 2, 2)),
    3, 'with the current version it saves');
select throws_ok(
    $$select * from public.save_sunday_count(pg_temp.sunday() - 1, 60, 0, null)$$,
    '22023', null, 'only on a Sunday');
select throws_ok(
    $$select * from public.save_sunday_count(pg_temp.sunday() - 14, 60, 0, null)$$,
    '55000', 'attendance_closed', 'not more than 7 days back');

select is(
    (select row(head_count, anonymous_newcomers, roll_taken, present)::text
     from public.sunday_overview(pg_temp.sunday()) where group_id = 'dddddddd-0000-4000-8000-000000000001'),
    '(60,2,t,2)', 'the overview shows the counts and each small group''s roll');
select is(
    (select row(roll_taken, present)::text
     from public.sunday_overview(pg_temp.sunday()) where group_id = 'dddddddd-0000-4000-8000-000000000002'),
    '(f,0)', 'a small group that has not taken its roll shows as not taken');

-- Newcomers (D8)
select lives_ok(
    $$select public.add_newcomer_visit(pg_temp.sunday(), null, '  Đặng   Thu Trang ', '0900 000 101', null, 'Came with a friend')$$,
    'the Secretary records a newcomer who agreed');
select is(
    (select row(full_name, consent_on = public.attendance_today())::text from public.newcomers
     where phone = '0900 000 101'),
    '("Đặng Thu Trang",t)', 'the name is tidied and the consent date set');
select throws_ok(
    $$select public.add_newcomer_visit(pg_temp.sunday(), null, 'No Contact', null, null, null)$$,
    '23514', null, 'a phone or an email is needed');

reset role;
-- An earlier visit, on a Sunday now closed.
insert into public.meetings (kind, meeting_date) values ('sunday', pg_temp.sunday() - 14)
on conflict on constraint meetings_one_per_day do nothing;
insert into public.newcomer_visits (newcomer_id, meeting_id)
select n.id, m.id from public.newcomers n, public.meetings m
where n.phone = '0900 000 101' and m.kind = 'sunday' and m.meeting_date = pg_temp.sunday() - 14;
-- Anonymous newcomers before erasing (the seed has some too).
create temporary table anon_before as
select coalesce(sum(anonymous_newcomers), 0)::int as n from public.meetings where kind = 'sunday';
grant select on anon_before to authenticated;
set local role authenticated;

select is(
    (select row(full_name, visits, matches)::text from public.newcomer_matches('dang thu trang', null, null)),
    '("Đặng Thu Trang",2,{name})', 'the same name without accents is suggested, with the visit count');
select is(
    (select matches from public.newcomer_matches('Someone Else', '+84 900 000 101', null)),
    '{phone}'::text[], 'the same phone in another form is suggested');

select is(
    (select row(visits, first_visit = pg_temp.sunday() - 14, last_visit = pg_temp.sunday())::text
     from public.newcomer_list() where full_name = 'Đặng Thu Trang'),
    '(2,t,t)', 'the list gives first and last visit and how many');

-- Who reads, who writes
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select ok((select count(*) > 0 from public.newcomers where phone = '0900 000 101'), 'Personnel (Staff Team) reads newcomers');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select ok((select count(*) > 0 from public.newcomer_list() where full_name = 'Đặng Thu Trang'), 'a group lead reads newcomers');
select throws_ok(
    $$select public.add_newcomer_visit(pg_temp.sunday(), null, 'Another One', '0900 000 102', null, null)$$,
    '42501', null, 'only the Secretary records newcomers');
select throws_ok(
    $$update public.newcomers set note = 'x' where phone = '0900 000 101'$$,
    '42501', null, 'no direct writes');

-- Erasing a newcomer keeps the Sunday totals (D9)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
create temporary table erased as select id from public.newcomers where phone = '0900 000 101';
select public.erase_newcomer((select id from erased));
reset role;
select is(
    (select sum(anonymous_newcomers)::int from public.meetings where kind = 'sunday') - (select n from anon_before),
    2, 'each visit of the erased newcomer counts as an anonymous newcomer');
select is(
    (select count(*)::int from audit.log
     where table_name in ('public.newcomers', 'public.newcomer_visits') and action <> 'erase'
       and (select id::text from erased) in (record_id, old_data ->> 'newcomer_id', new_data ->> 'newcomer_id')),
    0, 'their audit rows are gone');

-- Erasing a person removes their presence, keeps the rolls (D9)
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select public.erase_person(pg_temp.p(4), (select full_name from public.people where id = pg_temp.p(4)));
reset role;
select is(
    (select count(*)::int from public.attendance_marks where person_id = pg_temp.p(4)),
    0, 'the erased person''s marks are gone');
select is(
    (select count(*)::int from public.attendance_marks am
     join public.attendance_rolls r on r.id = am.roll_id
     join public.meetings m on m.id = r.meeting_id
     where m.kind = 'sunday' and m.meeting_date = pg_temp.sunday()
       and r.group_id = 'dddddddd-0000-4000-8000-000000000001'),
    1, 'the roll stays with the other marks');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.attendance_marks'
       and pg_temp.p(4)::text in (old_data ->> 'person_id', new_data ->> 'person_id')),
    0, 'and the audit of their marks is gone');

select * from finish();
rollback;
