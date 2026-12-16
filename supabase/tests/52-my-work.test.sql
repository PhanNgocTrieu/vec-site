-- 009-ministries T003 (plan D13): "My tasks" lists only the caller's unfinished tasks and
-- visits; the menu count is the overdue ones. Fake data: fake-data/seed/13-ministries.sql
--   media …07: two open tasks in "Fake Christmas service" (one overdue), one in "Fake
--     livestream setup", one visit to plan; leader …03: one task, two visits (one overdue).
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is(
    (select array_agg(title order by title) from public.my_work() where kind = 'task'),
    array['Fake camera check', 'Fake posters', 'Fake slides for the service'],
    'Media sees their open tasks, not the finished ones or other people''s');
select is(
    (select count(*)::int from public.my_work() where kind = 'visit'), 1,
    'and the visit they are asked to make');
select is(public.my_overdue_count(), 1, 'one of them is overdue');
select ok(
    (select overdue and plan_title = 'Fake Christmas service' and group_name_en = 'Worship Team'
     from public.my_work() where title = 'Fake posters'),
    'an overdue task comes with its plan and group');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is(
    (select count(*)::int from public.my_work() where kind = 'visit'), 2,
    'the Hai Chau lead has two open visits');
select is(public.my_overdue_count(), 1, 'one visit is overdue');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is(
    (select array_agg(row(title, status)::text) from public.my_work()),
    array['("Fake song lyrics",blocked)'],
    'the Secretary sees their blocked task; the done one is gone');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select is((select count(*)::int from public.my_work()), 0, 'the System admin has nothing to do');
select is(public.my_overdue_count(), 0, 'and nothing overdue');

select * from finish();
rollback;
