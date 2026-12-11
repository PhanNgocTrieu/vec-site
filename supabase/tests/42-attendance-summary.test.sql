-- 005-attendance-events T003 (plan D3): yearly present and absent counts. Meetings in 2025
-- are written directly (the 7-day rule is for users, T001), with the start date 2025-03-01.
-- Hai Chau (dddd…01): …03 lead and …04 member since 2025-01-05, …11 deputy from
-- 2025-06-01, …13 member until 2026-03-01, …07 only from 2026. …08 is in Son Tra.
begin;
select plan(16);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.p(n int) returns uuid language sql as $$
    select ('bbbbbbbb-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
-- A Hai Chau meeting on a date with these people present (an empty array: nobody came).
create function pg_temp.roll(d date, present int[]) returns void language plpgsql as $$
declare
    meeting uuid;
    roll uuid;
begin
    insert into public.meetings (kind, group_id, meeting_date)
    values ('small_group', 'dddddddd-0000-4000-8000-000000000001', d) returning id into meeting;
    insert into public.attendance_rolls (meeting_id, group_id)
    values (meeting, 'dddddddd-0000-4000-8000-000000000001') returning id into roll;
    insert into public.attendance_marks (roll_id, person_id)
    select roll, pg_temp.p(n) from unnest(present) n;
end;
$$;
create function pg_temp.row_of(n int) returns text language sql as $$
    select row(s.present, s.absent)::text from public.attendance_year_summary(2025, 'small_group') s
    where s.person_id = pg_temp.p(n);
$$;

update public.attendance_settings set start_date = date '2025-03-01';
select pg_temp.roll(date '2025-02-10', array[4]);         -- before the start date
select pg_temp.roll(date '2025-04-07', array[3, 4, 8]);   -- …08 visits
select pg_temp.roll(date '2025-05-05', array[3]);
select pg_temp.roll(date '2025-07-07', array[3, 11]);
-- A meeting whose roll was never taken.
insert into public.meetings (kind, group_id, meeting_date)
values ('small_group', 'dddddddd-0000-4000-8000-000000000001', date '2025-08-04');

-- Sunday totals
insert into public.meetings (kind, meeting_date, head_count, anonymous_newcomers) values
    ('sunday', date '2025-02-09', 70, 5),   -- before the start date
    ('sunday', date '2025-04-06', 80, 2);
insert into public.newcomers (full_name, phone, consent_on) values ('Fake Newcomer', '0900 000 201', date '2025-04-06');
insert into public.newcomer_visits (newcomer_id, meeting_id)
select n.id, m.id from public.newcomers n, public.meetings m
where n.full_name = 'Fake Newcomer' and m.meeting_date = date '2025-04-06';

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');

select is(pg_temp.row_of(3), '(3,0)', 'the lead came to all three taken meetings');
select is(pg_temp.row_of(4), '(1,2)', 'a meeting before the start date and an untaken one are not counted');
select is(pg_temp.row_of(11), '(1,0)', 'meetings before joining the group are not absences');
select is(pg_temp.row_of(13), '(0,3)', 'a member all year is absent from each taken meeting');
select is(pg_temp.row_of(8), '(1,0)', 'a visitor is present, never absent from a group they are not in');
select is(pg_temp.row_of(7), null, 'someone who joined later is not listed');
select is(
    (select groups from public.attendance_year_summary(2025, 'small_group') where person_id = pg_temp.p(4)),
    '[{"id": "dddddddd-0000-4000-8000-000000000001", "nameEn": "Hai Chau group (fake)", "nameVi": "Nhóm Hải Châu (giả)"}]'::jsonb,
    'each row names the group');
select is(
    (select row(count(*) > 0, bool_and(present is null and absent is null))::text
     from public.attendance_year_summary(2024, 'small_group')),
    '(t,t)', 'a year before the start date has no data, not zero');
select is(
    (select count(*)::int from public.attendance_year_summary(2025, 'ministry') where present > 0 or absent > 0),
    0, 'each kind is counted on its own');

select is(
    (select row(services, head_count, newcomers)::text from public.sunday_year_totals(2025)),
    '(1,80,3)', 'Sunday totals: services, head count, newcomers recorded and anonymous, from the start date');
select is(
    (select row(services, head_count, newcomers)::text from public.sunday_year_totals(2024)),
    '(,,)', 'no Sunday totals before the start date');

-- Scope (D6)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is(
    (select count(*)::int from public.attendance_year_summary(2025, 'small_group')),
    5, 'the lead sees their group and its visitor');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is(
    (select count(*)::int from public.attendance_year_summary(2025, 'small_group') where person_id = pg_temp.p(4)),
    0, 'Core Team does not see a group that does not report to them');
select ok(
    (select count(*) > 0 from public.attendance_year_summary(2025, 'small_group')),
    'but sees the group they lead');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is(
    (select count(*)::int from public.attendance_year_summary(2025, 'small_group')),
    0, 'the Treasurer sees nobody');
select throws_ok(
    $$select * from public.sunday_year_totals(2025)$$,
    '42501', null, 'nor the Sunday totals');

select * from finish();
rollback;
