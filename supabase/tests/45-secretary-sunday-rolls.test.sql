-- 005 T014 (spec v0.9, plan D19): the Secretary marks and corrects every cell group's
-- Sunday roll, within the same dates; other meetings stay with their leads. Fake data:
--   secretary …06 (person …02) leads Worship (a department), no cell group.
--   leader …03 leads Hai Chau (dddd…01); deacon …02 leads Son Tra (dddd…02); media …07.
begin;
select plan(13);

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
-- This test's own Sunday: drop whatever an earlier run or the seed left on it.
delete from public.meetings where kind = 'sunday' and meeting_date = pg_temp.sunday();

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');

select is(
    public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), true),
    1, 'the Secretary marks a member of a cell group they do not lead');
select lives_ok(
    $$select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000002', pg_temp.sunday(), pg_temp.p(9), true)$$,
    'the Secretary marks another cell group too');
select ok(
    (select bool_and(editable) from public.attendance_roll('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday())),
    'the Sunday roll is editable for the Secretary');
select is(
    public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), false),
    0, 'the Secretary corrects a mark');
select lives_ok(
    $$select public.open_empty_roll('sunday', 'dddddddd-0000-4000-8000-000000000002', pg_temp.sunday())$$,
    'the Secretary may record "nobody came" for a cell group');

select throws_ok(
    $$select public.set_attendance('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today(), pg_temp.p(4), true)$$,
    '42501', null, 'the Secretary does not take a cell group meeting');
select throws_ok(
    $$select public.set_attendance('ministry', (select id from public.groups where name_en = 'Media Team'), public.attendance_today(), pg_temp.p(11), true)$$,
    '42501', null, 'the Secretary does not take another department meeting');
select ok(
    not (select bool_or(editable) from public.attendance_roll('small_group', 'dddddddd-0000-4000-8000-000000000001', public.attendance_today())),
    'a cell group meeting roll is read only for the Secretary');
select throws_ok(
    $$select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday() - 14, pg_temp.p(4), true)$$,
    '55000', null, 'the 7-day window holds for the Secretary');
select throws_ok(
    $$select public.set_attendance('sunday', (select id from public.groups where name_en = 'Worship Team'), pg_temp.sunday(), pg_temp.p(2), true)$$,
    '22023', null, 'departments have no Sunday roll');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select throws_ok(
    $$select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), true)$$,
    '42501', null, 'Media cannot mark a Sunday roll');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$select public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), true)$$,
    '42501', null, 'a Core Team member who leads another group cannot mark this one');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is(
    public.set_attendance('sunday', 'dddddddd-0000-4000-8000-000000000001', pg_temp.sunday(), pg_temp.p(4), true),
    1, 'the lead still marks their own cell group');

select * from finish();
rollback;
