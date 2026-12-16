-- 005-attendance-events T001 (plan D1–D6, D10): who marks attendance, when, and who reads
-- it. Fake data (fake-data/seed/04-groups.sql, 05-org-chart.sql):
--   leader …03 (person …03) leads Hai Chau (dddd…01): members …11 deputy, …04, …07; …13 left.
--   deacon …02 (person …01, Core Team) leads Son Tra (dddd…02); Media reports to them.
--   secretary …06 (person …02) leads Worship (…12 a member).
--   coreleader …13: Core Team Leader. Small groups report to person …06.
begin;
select plan(34);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.grp(n text) returns uuid language sql as $$
    select id from public.groups where name_en = n;
$$;
create function pg_temp.p(n int) returns uuid language sql as $$
    select ('bbbbbbbb-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
-- Most recent Sunday on or before today (Vietnam time).
create function pg_temp.sunday() returns date language sql as $$
    select public.attendance_today() - (extract(isodow from public.attendance_today())::int % 7);
$$;

update public.attendance_settings set start_date = public.attendance_today() - 60;

set local role authenticated;

-- Group meetings (US1)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is(
    public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(4), true),
    1, 'the lead marks a member present; the count comes back');
select is(
    public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(4), true),
    1, 'marking twice keeps one row');
select is(
    public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(7), true),
    2, 'marks for two people are both kept');
select is(
    public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(8), true),
    3, 'a visitor from outside the group can be marked present');
select is(
    public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(7), false),
    2, 'tapping again marks them absent');

select is(
    (select count(*)::int from public.attendance_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today())),
    5, 'the roll lists the four members on that date plus the visitor, not the past member');
select is(
    (select row(is_member, present)::text from public.attendance_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today())
     where person_id = pg_temp.p(8)),
    '(f,t)', 'the visitor is listed as present, not as a member');
select ok(
    (select bool_and(taken and editable) from public.attendance_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today())),
    'the roll is taken and still editable today');

select throws_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000002', public.attendance_today(), pg_temp.p(8), true)$$,
    '42501', null, 'a lead cannot mark another group');

-- Dates (D5)
select throws_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() - 8, pg_temp.p(4), true)$$,
    '55000', 'attendance_closed', 'more than 7 days back is closed');
select lives_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() - 7, pg_temp.p(4), true)$$,
    '7 days back is still open');
select throws_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() + 1, pg_temp.p(4), true)$$,
    '55000', 'attendance_closed', 'a future date is refused');
select ok(
    (select bool_and(not editable) from public.attendance_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() - 8)),
    'an older meeting is read only');

reset role;
update public.attendance_settings set start_date = public.attendance_today() - 3;
set local role authenticated;
select throws_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() - 5, pg_temp.p(4), true)$$,
    '55000', 'attendance_closed', 'a date before the attendance start date is refused');
reset role;
update public.attendance_settings set start_date = public.attendance_today() - 60;
set local role authenticated;

select is(
    public.open_empty_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() - 1),
    0, '"nobody came" records an empty roll');
select ok(
    (select bool_and(taken and not present) from public.attendance_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today() - 1)),
    'that meeting counts as taken, everyone absent');

-- Sunday service (US2): each small group's own roll
select is(
    public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), true),
    1, 'the lead marks their small group at the Sunday service');
select throws_ok(
    $$select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday() - 1, pg_temp.p(4), true)$$,
    '22023', null, 'a Sunday service is on a Sunday');
select throws_ok(
    $$select * from public.attendance_roll('sunday', 'dddddddd-0000-4000-8000-000000000002', pg_temp.sunday())$$,
    '42501', null, 'a lead does not see the Sunday roll of another small group');

-- Ministries
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is(
    public.set_attendance('ministry', pg_temp.grp('Worship Team'), public.attendance_today(), pg_temp.p(12), true),
    1, 'the lead of a ministry marks its meeting');
select throws_ok(
    $$select public.set_attendance('sunday', pg_temp.grp('Worship Team'), pg_temp.sunday(), pg_temp.p(12), true)$$,
    '22023', null, 'ministries have no Sunday roll');
select throws_ok(
    $$select public.set_attendance('small_group', pg_temp.grp('Worship Team'), public.attendance_today(), pg_temp.p(12), true)$$,
    '22023', null, 'the kind must match the group');
select throws_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(4), true)$$,
    '42501', null, 'the Secretary does not mark a group they do not lead');

reset role;
alter table public.groups disable trigger user;
update public.groups set archived_at = now() where name_en = 'Worship Team';
alter table public.groups enable trigger user;
set local role authenticated;
select throws_ok(
    $$select public.set_attendance('ministry', pg_temp.grp('Worship Team'), public.attendance_today(), pg_temp.p(12), false)$$,
    '55000', null, 'an archived group opens no meeting');

-- Reading (D6)
-- Every Hai Chau roll, counted without RLS: the seeded ones and the ones made above. Some
-- dates above can fall on a seeded meeting (on Wednesdays, today - 7 is one), so the
-- number made by this test alone depends on the weekday.
reset role;
create temp table hai_chau_rolls as
select count(*)::int as n from public.attendance_rolls
where group_id = 'dddddddd-0000-4000-8000-000000000001';
grant select on hai_chau_rolls to authenticated;
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is(
    (select count(*)::int from public.attendance_rolls
     where group_id = 'dddddddd-0000-4000-8000-000000000001'),
    (select n from hai_chau_rolls), 'the Secretary sees every roll');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select is(
    (select count(*)::int from public.attendance_rolls
     where group_id = 'dddddddd-0000-4000-8000-000000000001'),
    (select n from hai_chau_rolls), 'the Core Team Leader sees every roll');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is(
    (select count(*)::int from public.attendance_rolls where group_id = 'dddddddd-0000-4000-8000-000000000001'),
    0, 'Core Team does not see a group that does not report to them');
select ok(
    pg_temp.grp('Media Team') in (select public.attendance_group_ids())
    and 'dddddddd-0000-4000-8000-000000000002' in (select public.attendance_group_ids()),
    'Core Team sees the ministries reporting to them and the group they lead');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is(
    (select count(*)::int from public.meetings) + (select count(*)::int from public.attendance_rolls)
        + (select count(*)::int from public.attendance_marks),
    0, 'the Treasurer sees no attendance');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is(
    (select count(*)::int from public.meetings) + (select count(*)::int from public.attendance_rolls)
        + (select count(*)::int from public.attendance_marks),
    0, 'Media sees no attendance');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select is(
    (select count(*)::int from public.meetings) + (select count(*)::int from public.attendance_rolls)
        + (select count(*)::int from public.attendance_marks),
    0, 'the System admin sees no attendance');

-- Writes only through the functions; the start date only by the System admin (D10)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$insert into public.attendance_marks (roll_id, person_id) select id, pg_temp.p(9) from public.attendance_rolls limit 1$$,
    '42501', null, 'no direct writes to marks');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
update public.attendance_settings set start_date = date '2020-01-01';
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select isnt(public.attendance_start_date(), date '2020-01-01', 'the Secretary cannot change the start date');
update public.attendance_settings set start_date = date '2027-01-01';
select is(public.attendance_start_date(), date '2027-01-01', 'the System admin sets the start date');

select * from finish();
rollback;
