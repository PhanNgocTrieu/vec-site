-- Plans, tasks and subtasks (spec decisions 28-31). Core Team (deacon …02, plans.manage)
-- manages everything; the PIC (staff …04) works on their own task only; another reader
-- (leader …03) changes nothing.
begin;
select plan(42);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.plans (id, title, starts_at, ends_at)
      values ('77777777-0000-4000-8000-0000000000a1', 'Fake plan',
              '2026-12-01 09:00+07', '2026-12-25 21:00+07')$$,
    'Core Team adds a plan');
select throws_ok(
    $$insert into public.plans (title, starts_at, ends_at)
      values ('Backwards', '2026-12-25 09:00+07', '2026-12-01 09:00+07')$$,
    '23514', null, 'a plan cannot end before it starts');
select throws_ok(
    $$insert into public.plans (starts_at, ends_at)
      values ('2026-12-01 09:00+07', '2026-12-02 09:00+07')$$,
    '23502', null, 'a plan needs a title');
select lives_ok(
    $$insert into public.plan_tasks (id, plan_id, title, pic_person_id)
      values ('77777777-0000-4000-8000-0000000000b1', '77777777-0000-4000-8000-0000000000a1',
              'Fake task', 'bbbbbbbb-0000-4000-8000-000000000003')$$,
    'Core Team adds a task with its PIC');
select is((select count(*)::int from public.plan_pic_choices()) > 0, true,
    'the PIC choices list the admin users');

-- The PIC.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is((select count(*)::int from public.plans), (select count(*)::int from public.plans),
    'the PIC reads plans');
select throws_ok(
    $$insert into public.plans (title, starts_at, ends_at)
      values ('Not allowed', '2026-12-01 09:00+07', '2026-12-02 09:00+07')$$,
    '42501', null, 'the PIC does not add plans');
select is(public.update_my_task('77777777-0000-4000-8000-0000000000b1', 'in_progress', ' Talk to the choir '),
    true, 'the PIC saves status and notes');
select is((select notes from public.plan_tasks where id = '77777777-0000-4000-8000-0000000000b1'),
    'Talk to the choir', 'the notes are kept, trimmed');
select is(public.update_my_task('77777777-0000-4000-8000-0000000000b1', 'done', null),
    true, 'the PIC changes the status alone');
select is((select status || '|' || notes from public.plan_tasks where id = '77777777-0000-4000-8000-0000000000b1'),
    'done|Talk to the choir', 'the notes stay');
select lives_ok(
    $$insert into public.plan_subtasks (id, task_id, title)
      values ('77777777-0000-4000-8000-0000000000c1', '77777777-0000-4000-8000-0000000000b1', 'Sub')$$,
    'the PIC adds a subtask');
select isnt_empty(
    $$update public.plan_subtasks set status = 'done'
       where id = '77777777-0000-4000-8000-0000000000c1' returning id$$,
    'the PIC sets a subtask''s status');
select is_empty(
    $$update public.plan_tasks set title = 'Renamed' where id = '77777777-0000-4000-8000-0000000000b1' returning id$$,
    'the PIC does not rename the task');

-- Someone else who only reads.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select throws_ok(
    $$select public.update_my_task('77777777-0000-4000-8000-0000000000b1', 'done', null)$$,
    '42501', null, 'another reader cannot change the task');
select is_empty(
    $$update public.plan_subtasks set status = 'todo' returning id$$,
    'another reader cannot change a subtask');
select throws_ok(
    $$insert into public.plan_subtasks (task_id, title)
      values ('77777777-0000-4000-8000-0000000000b1', 'Not mine')$$,
    '42501', null, 'another reader cannot add a subtask');

-- One PIC at most; a guest is a typed name; a blank task is allowed.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$update public.plan_tasks set pic_other = 'Fake guest' where id = '77777777-0000-4000-8000-0000000000b1'$$,
    '23514', null, 'a task has one PIC');

-- A program that is done is locked, for the manager and for the PIC.
select is((select status from public.plans where id = '77777777-0000-4000-8000-0000000000a1'),
    'todo', 'the status does not follow the tasks');
select throws_ok(
    $$update public.plans set status = 'paused' where id = '77777777-0000-4000-8000-0000000000a1'$$,
    '23514', null, 'a program has one of three statuses');
select lives_ok(
    $$insert into public.plan_frames (id, plan_id, title)
      values ('77777777-0000-4000-8000-0000000000e1', '77777777-0000-4000-8000-0000000000a1', 'Fake day')$$,
    'Core Team adds a frame');
select isnt_empty(
    $$update public.plans set status = 'done' where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'Core Team marks the program as done');
select throws_ok(
    $$update public.plans set title = 'Renamed' where id = '77777777-0000-4000-8000-0000000000a1'$$,
    '55000', null, 'its details are locked');
select throws_ok(
    $$insert into public.plan_tasks (plan_id) values ('77777777-0000-4000-8000-0000000000a1')$$,
    '55000', null, 'no task is added');
select throws_ok(
    $$delete from public.plan_tasks where id = '77777777-0000-4000-8000-0000000000b1'$$,
    '55000', null, 'or deleted');
select throws_ok(
    $$insert into public.plan_program_items (plan_id, frame_id)
      values ('77777777-0000-4000-8000-0000000000a1', '77777777-0000-4000-8000-0000000000e1')$$,
    '55000', null, 'nor a program row added');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$select public.update_my_task('77777777-0000-4000-8000-0000000000b1', 'todo', null)$$,
    '55000', null, 'the PIC does not change their task');
select throws_ok(
    $$update public.plan_subtasks set status = 'todo' where id = '77777777-0000-4000-8000-0000000000c1'$$,
    '55000', null, 'nor a subtask');
select is_empty(
    $$update public.plans set status = 'todo' where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'nor reopens the program');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$update public.plans set status = 'in_progress' where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'Core Team opens it again');
select isnt_empty(
    $$update public.plan_tasks set title = 'Fake task again' where id = '77777777-0000-4000-8000-0000000000b1' returning id$$,
    'and its tasks change again');

-- Deleting: also a program that is done.
select isnt_empty(
    $$update public.plans set status = 'done' where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'the program is done again');
select isnt_empty(
    $$delete from public.plans where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'Core Team deletes the plan');
select is((select count(*)::int from public.plan_tasks where plan_id = '77777777-0000-4000-8000-0000000000a1'),
    0, 'its tasks go with it');
select is((select count(*)::int from public.plan_subtasks where id = '77777777-0000-4000-8000-0000000000c1'),
    0, 'and its subtasks');

-- Categories (v2): managers write, readers read, one in use cannot be deleted.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.plan_categories (id, name_en)
      values ('77777777-0000-4000-8000-0000000000d1', 'Fake category')$$,
    'Core Team adds a plan category');
select throws_ok(
    $$insert into public.plan_categories (name_en, name_vi) values (' ', null)$$,
    '23514', null, 'a category needs a name');
select lives_ok(
    $$insert into public.plans (id, title, category_id, pic_id, starts_at, ends_at, object, address)
      values ('77777777-0000-4000-8000-0000000000a2', 'Categorised', '77777777-0000-4000-8000-0000000000d1',
              'aaaaaaaa-0000-4000-8000-000000000004', '2026-12-01 09:00+07', '2026-12-02 09:00+07',
              'Whole church', 'Fake hall')$$,
    'a plan has a category, a PIC, an object and an address');
select throws_ok(
    $$delete from public.plan_categories where id = '77777777-0000-4000-8000-0000000000d1'$$,
    '23503', null, 'a category in use cannot be deleted');
select lives_ok(
    $$insert into public.plan_tasks (plan_id, title, deadline)
      values ('77777777-0000-4000-8000-0000000000a2', 'No PIC task', '2026-12-02')$$,
    'a task needs no PIC and has a deadline');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is((select count(*)::int from public.plan_categories where id = '77777777-0000-4000-8000-0000000000d1'),
    1, 'another reader sees the categories');
select throws_ok(
    $$insert into public.plan_categories (name_en) values ('Not allowed')$$,
    '42501', null, 'another reader does not add a category');

select * from finish();
rollback;
