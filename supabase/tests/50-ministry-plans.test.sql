-- 009-ministries T001 (plan D1–D8, D16): who edits and reads plans, task status and notes.
-- Fake data (fake-data/seed/01-users.sql, 04-groups.sql, 05-org-chart.sql):
--   pastoral …01 (Head Unit), coreleader …13 (Core Team Leader): every group.
--   deacon …02 (person …01, Core Team): Media and Translation report to them; leads Son Tra.
--   leader …03 leads Hai Chau (dddd…01); secretary …06 leads Worship Team.
--   media …07, treasurer …05, sysadmin …09: no plans of their own.
--   invited …12 and disabled …11 cannot be given tasks.
begin;
select plan(37);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.u(n int) returns uuid language sql as $$
    select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.grp(n text) returns uuid language sql as $$
    select id from public.groups where name_en = n;
$$;

-- Ids of the rows made below, kept across role switches.
create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

set local role authenticated;

-- Who adds plans (D3)
select pg_temp.act_as(pg_temp.u(1)::text);
select lives_ok(
    $$with r as (insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values ('dddddddd-0000-4000-8000-000000000001', 'Fake Hai Chau picnic', current_date, current_date + 2) returning id) insert into ids select 'hai_chau', id from r$$,
    'the Head Unit adds a plan to any group');
select pg_temp.act_as(pg_temp.u(2)::text);
select lives_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values (pg_temp.grp('Media Team'), 'Fake Media week', current_date, current_date + 6)$$,
    'Core Team adds a plan to a ministry that reports to them');
select lives_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values ('dddddddd-0000-4000-8000-000000000002', 'Fake Son Tra outing', current_date, current_date)$$,
    'Core Team adds a plan to the small group they lead');
select throws_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values ('dddddddd-0000-4000-8000-000000000001', 'Fake', current_date, current_date)$$,
    '42501', null, 'Core Team cannot add a plan to a group that does not report to them');
-- A small group that reports to them counts too (D3: ministries and small groups).
reset role;
alter table public.groups disable trigger user;
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000001'
where id = 'dddddddd-0000-4000-8000-000000000001';
alter table public.groups enable trigger user;
set local role authenticated;
select pg_temp.act_as(pg_temp.u(2)::text);
select lives_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values ('dddddddd-0000-4000-8000-000000000001', 'Fake reporting small group', current_date - 30, current_date - 30)$$,
    'Core Team adds a plan to a small group that reports to them');
reset role;
alter table public.groups disable trigger user;
update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000006'
where id = 'dddddddd-0000-4000-8000-000000000001';
alter table public.groups enable trigger user;
set local role authenticated;
select pg_temp.act_as(pg_temp.u(3)::text);
select lives_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values ('dddddddd-0000-4000-8000-000000000001', 'Fake Hai Chau prayer night', current_date, current_date)$$,
    'a group lead adds a plan to their group');
select throws_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values ('dddddddd-0000-4000-8000-000000000002', 'Fake', current_date, current_date)$$,
    '42501', null, 'a group lead cannot add a plan to another group');
select pg_temp.act_as(pg_temp.u(7)::text);
select throws_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on)
      values (pg_temp.grp('Worship Team'), 'Fake', current_date, current_date)$$,
    '42501', null, 'Media cannot add a plan');

-- The Worship lead builds a plan (US1, US2)
select pg_temp.act_as(pg_temp.u(6)::text);
select throws_ok(
    $$insert into public.ministry_plans (group_id, title, starts_on, ends_on, owner_id)
      values (pg_temp.grp('Worship Team'), 'Fake', current_date, current_date, 'aaaaaaaa-0000-4000-8000-000000000012')$$,
    '22023', null, 'the person in charge must be an active admin user');
with r as (insert into public.ministry_plans (group_id, title, starts_on, ends_on, owner_id)
    values (pg_temp.grp('Worship Team'), 'Fake Christmas service', current_date, current_date + 10, pg_temp.u(6))
    returning id) insert into ids select 'worship', id from r;
with r as (insert into public.plan_activities (plan_id, title, due_on)
    values ((select id from ids where name = 'worship'), 'Fake rehearsals', current_date + 5)
    returning id) insert into ids select 'activity', id from r;
with r as (insert into public.plan_tasks (activity_id, title, due_on)
    values ((select id from ids where name = 'activity'), 'Fake slides', current_date + 3)
    returning id) insert into ids select 'task', id from r;
with r as (insert into public.plan_tasks (activity_id, title, due_on)
    values ((select id from ids where name = 'activity'), 'Fake posters', current_date - 2)
    returning id) insert into ids select 'late', id from r;
select is(
    (select plan_id from public.plan_tasks where id = (select id from ids where name = 'task')),
    (select id from ids where name = 'worship'), 'a task takes the plan of its activity');
select lives_ok(
    $$insert into public.plan_task_assignees (task_id, profile_id)
      values ((select id from ids where name = 'task'), 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    'the lead gives a task to an admin user from another ministry');
select throws_ok(
    $$insert into public.plan_task_assignees (task_id, profile_id)
      values ((select id from ids where name = 'task'), 'aaaaaaaa-0000-4000-8000-000000000012')$$,
    '22023', null, 'a task cannot go to an account that never signed in');
select throws_ok(
    $$insert into public.plan_task_assignees (task_id, profile_id)
      values ((select id from ids where name = 'task'), 'aaaaaaaa-0000-4000-8000-000000000011')$$,
    '22023', null, 'a task cannot go to a disabled account');
update public.ministry_plans set title = 'Fake Christmas service 2026' where id = (select id from ids where name = 'worship');
update public.ministry_plans set description = 'Fake' where id = (select id from ids where name = 'worship');
select is(
    (select version from public.ministry_plans where id = (select id from ids where name = 'worship')),
    3, 'each edit raises the version');
select throws_ok(
    $$update public.plan_tasks set status = 'done' where id = (select id from ids where name = 'task')$$,
    '42501', null, 'the status is not changed by a plain update');

-- Reading (D4)
select pg_temp.act_as(pg_temp.u(7)::text);
select ok(
    exists (select 1 from public.ministry_plans where id = (select id from ids where name = 'worship')),
    'the person given a task reads that plan');
select ok(
    not exists (select 1 from public.ministry_plans where id = (select id from ids where name = 'hai_chau')),
    'but not other plans');
select is(
    (select count(*)::int from public.plan_tasks where plan_id = (select id from ids where name = 'worship')),
    2, 'they read every task of that plan, to follow its progress');
update public.plan_tasks set title = 'Fake changed' where id = (select id from ids where name = 'task');
select is(
    (select title from public.plan_tasks where id = (select id from ids where name = 'task')),
    'Fake slides', 'the person given a task cannot rename it');
select throws_ok(
    $$select public.assignable_profiles()$$,
    '42501', null, 'someone who gives no tasks does not list admin users');

-- Status and notes (D5, D6)
select is(
    public.set_task_status((select id from ids where name = 'task'), 'doing', 1),
    2, 'the person given the task starts it; the new version comes back');
select throws_ok(
    format($$select public.set_task_status(%L, 'blocked', 2)$$, (select id from ids where name = 'task')),
    '22023', null, '"blocked" needs a note');
select is(
    public.set_task_status((select id from ids where name = 'task'), 'blocked', 2, 'Fake projector missing'),
    3, 'with a note it is saved');
select is(
    (select count(*)::int from public.task_note_thread((select id from ids where name = 'task'))),
    1, 'the note is in the thread');
select throws_ok(
    format($$select public.set_task_status(%L, 'done', 2)$$, (select id from ids where name = 'task')),
    '40001', null, 'an old version is refused');
select ok(
    public.add_task_note((select id from ids where name = 'task'), 'Fake borrowed one') is not null,
    'the person given the task adds a note');

select pg_temp.act_as(pg_temp.u(5)::text);
select throws_ok(
    format($$select public.set_task_status(%L, 'done', 3)$$, (select id from ids where name = 'task')),
    '42501', null, 'someone else cannot change the status');
select throws_ok(
    format($$select public.add_task_note(%L, 'Fake')$$, (select id from ids where name = 'task')),
    '42501', null, 'nor add a note');
select pg_temp.act_as(pg_temp.u(9)::text);
select ok(
    not exists (select 1 from public.ministry_plans
                where id in (select id from ids where name in ('worship', 'hai_chau'))),
    'the System admin reads no plans');

-- Progress (D7, D8)
select pg_temp.act_as(pg_temp.u(13)::text);
select is(
    (select row(total, done, overdue, blocked)::text
     from public.plan_progress((select id from ids where name = 'worship')) where profile_id is null),
    '(2,0,1,1)', 'progress: two tasks, one overdue, one blocked');
select is(
    (select row(total, blocked, not_responsible)::text
     from public.plan_progress((select id from ids where name = 'worship')) where profile_id = pg_temp.u(7)),
    '(1,1,f)', 'progress per person given a task');
select ok(
    (select overdue_tasks = 1 from public.plan_overview(pg_temp.grp('Worship Team'))
     where id = (select id from ids where name = 'worship')),
    'the plan list counts the overdue task');
select is(
    (select count(*)::int from public.plan_calendar(current_date, current_date)
     where title in ('Fake Hai Chau picnic', 'Fake Media week', 'Fake Son Tra outing',
                     'Fake Hai Chau prayer night', 'Fake Christmas service 2026')),
    5, 'the Core Team Leader sees plans of every group on the calendar');

-- Audit without the text (D16)
reset role;
select ok(
    (select bool_and(not (new_data ? 'body')) from audit.log where table_name = 'public.plan_task_notes')
    and exists (select 1 from audit.log where table_name = 'public.plan_task_notes'),
    'notes are logged without their text');

-- Archived group: read only
alter table public.groups disable trigger user;
update public.groups set archived_at = now() where name_en = 'Worship Team';
alter table public.groups enable trigger user;
set local role authenticated;
select pg_temp.act_as(pg_temp.u(13)::text);
select throws_ok(
    $$insert into public.plan_activities (plan_id, title) values ((select id from ids where name = 'worship'), 'Fake')$$,
    '55000', null, 'an archived group''s plan takes no new activity');
select throws_ok(
    format($$select public.set_task_status(%L, 'done', 3)$$, (select id from ids where name = 'task')),
    '55000', null, 'and its tasks keep their status');

-- Removing a plan (only by the database owner; users have no delete) takes its activities
-- and tasks with it, even in an archived group.
reset role;
select lives_ok(
    format($$delete from public.ministry_plans where id = %L$$, (select id from ids where name = 'worship')),
    'a removed plan takes its activities and tasks with it');

select * from finish();
rollback;
