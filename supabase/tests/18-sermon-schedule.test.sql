-- Sermon schedule (owner, 2026-12-25): every admin reads; who manages programs writes.
-- Accounts: deacon …02 (sermons.manage), staff …04 (sermons.view only).
begin;
select plan(10);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.sermon_schedule (sunday, title) values ('2045-01-01', 'Fake title')$$,
    'Core Team fills a Sunday');
select lives_ok(
    $$update public.sermon_schedule set opening_prayer = 'Fake Prayer', worship_leader = 'Fake Singer', preacher = 'Fake preacher', logistics = 'Fake One, Fake Two', welcoming = 'Fake Greeter' where sunday = '2045-01-01'$$,
    'and changes it');
select throws_ok(
    $$insert into public.sermon_schedule (sunday) values ('2045-01-02')$$,
    '23514', null, 'only Sundays');
select throws_ok(
    $$delete from public.sermon_schedule where sunday = '2045-01-01'$$,
    '42501', null, 'nothing is deleted');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select preacher from public.sermon_schedule where sunday = '2045-01-01'),
    'Fake preacher', 'Staff read the schedule');
select throws_ok(
    $$insert into public.sermon_schedule (sunday) values ('2045-01-08')$$,
    '42501', null, 'Staff cannot add');
update public.sermon_schedule set title = 'Changed' where sunday = '2045-01-01';
select is(
    (select title from public.sermon_schedule where sunday = '2045-01-01'),
    'Fake title', 'Staff cannot change');
update public.sermon_schedule set welcoming = 'Changed' where sunday = '2045-01-01';
select is(
    (select concat_ws('|', opening_prayer, worship_leader, logistics, welcoming) from public.sermon_schedule where sunday = '2045-01-01'),
    'Fake Prayer|Fake Singer|Fake One, Fake Two|Fake Greeter', 'Staff read the opening prayer, worship leader, logistics and welcoming, and cannot change them');
reset role;
select throws_ok(
    $$update public.sermon_schedule set logistics = repeat('x', 201) where sunday = '2045-01-01'$$,
    '23514', null, 'logistics is at most 200 characters');
select ok(
    (select count(*) from audit.log where table_name = 'public.sermon_schedule') >= 2,
    'changes are in the audit log');

select * from finish();
rollback;
