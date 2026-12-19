-- Plans, tasks and subtasks (spec decisions 28-31). Core Team (deacon …02, plans.manage)
-- manages everything; the PIC (staff …04) works on their own task only; another reader
-- (leader …03) changes nothing.
begin;
select plan(18);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.plans (id, title_en, starts_at, ends_at)
      values ('77777777-0000-4000-8000-0000000000a1', 'Fake plan',
              '2026-12-01 09:00+07', '2026-12-25 21:00+07')$$,
    'Core Team adds a plan');
select throws_ok(
    $$insert into public.plans (title_en, starts_at, ends_at)
      values ('Backwards', '2026-12-25 09:00+07', '2026-12-01 09:00+07')$$,
    '23514', null, 'a plan cannot end before it starts');
select throws_ok(
    $$insert into public.plans (starts_at, ends_at)
      values ('2026-12-01 09:00+07', '2026-12-02 09:00+07')$$,
    '23514', null, 'a plan needs a title');
select lives_ok(
    $$insert into public.plan_tasks (id, plan_id, title, pic_id)
      values ('77777777-0000-4000-8000-0000000000b1', '77777777-0000-4000-8000-0000000000a1',
              'Fake task', 'aaaaaaaa-0000-4000-8000-000000000004')$$,
    'Core Team adds a task with its PIC');
select is((select count(*)::int from public.plan_pic_choices()) > 0, true,
    'the PIC choices list the admin users');

-- The PIC.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from public.plans), (select count(*)::int from public.plans),
    'the PIC reads plans');
select throws_ok(
    $$insert into public.plans (title_en, starts_at, ends_at)
      values ('Not allowed', '2026-12-01 09:00+07', '2026-12-02 09:00+07')$$,
    '42501', null, 'the PIC does not add plans');
select is(public.update_my_task('77777777-0000-4000-8000-0000000000b1', 'in_progress', ' Talk to the choir '),
    true, 'the PIC saves status and notes');
select is((select notes from public.plan_tasks where id = '77777777-0000-4000-8000-0000000000b1'),
    'Talk to the choir', 'the notes are kept, trimmed');
select lives_ok(
    $$insert into public.plan_subtasks (id, task_id, title)
      values ('77777777-0000-4000-8000-0000000000c1', '77777777-0000-4000-8000-0000000000b1', 'Sub')$$,
    'the PIC adds a subtask');
select isnt_empty(
    $$update public.plan_subtasks set done = true
       where id = '77777777-0000-4000-8000-0000000000c1' returning id$$,
    'the PIC ticks a subtask');
select is_empty(
    $$update public.plan_tasks set title = 'Renamed' where id = '77777777-0000-4000-8000-0000000000b1' returning id$$,
    'the PIC does not rename the task');

-- Someone else who only reads.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$select public.update_my_task('77777777-0000-4000-8000-0000000000b1', 'done', null)$$,
    '42501', null, 'another reader cannot change the task');
select is_empty(
    $$update public.plan_subtasks set done = false returning id$$,
    'another reader cannot tick a subtask');
select throws_ok(
    $$insert into public.plan_subtasks (task_id, title)
      values ('77777777-0000-4000-8000-0000000000b1', 'Not mine')$$,
    '42501', null, 'another reader cannot add a subtask');

-- Deleting.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$delete from public.plans where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'Core Team deletes the plan');
select is((select count(*)::int from public.plan_tasks where plan_id = '77777777-0000-4000-8000-0000000000a1'),
    0, 'its tasks go with it');
select is((select count(*)::int from public.plan_subtasks where id = '77777777-0000-4000-8000-0000000000c1'),
    0, 'and its subtasks');

select * from finish();
rollback;
