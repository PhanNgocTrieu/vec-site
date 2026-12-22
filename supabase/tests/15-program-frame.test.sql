-- Program frame and the situation / goal of a plan (owner, 2026-12-22). Core Team (deacon …02,
-- plans.manage) adds, changes and deletes frame rows; Staff (…04, plans.view) only read.
begin;
select plan(10);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$update public.plans set situation = 'Fake situation', goal = 'Fake goal'
      where id = '99999999-0000-4000-8000-000000000204'$$,
    'Core Team writes the situation and goal');
select lives_ok(
    $$insert into public.plan_program_items (id, plan_id, start_time, end_time, title, details, note)
      values ('77777777-0000-4000-8000-0000000000f1', '99999999-0000-4000-8000-000000000204',
              '09:00', '09:30', 'Fake ice breaker', 'Fake details', 'Fake note')$$,
    'Core Team adds a frame row');
select throws_ok(
    $$insert into public.plan_program_items (plan_id, start_time, end_time, title)
      values ('99999999-0000-4000-8000-000000000204', '10:00', '09:00', 'Fake')$$,
    '23514', null, 'a slot cannot end before it starts');
select throws_ok(
    $$insert into public.plan_program_items (plan_id, start_time, title)
      values ('99999999-0000-4000-8000-000000000204', '10:00', '  ')$$,
    '23514', null, 'a frame row needs a name');
select lives_ok(
    $$update public.plan_program_items set title = 'Fake worship'
      where id = '77777777-0000-4000-8000-0000000000f1'$$,
    'Core Team changes a frame row');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select title from public.plan_program_items where id = '77777777-0000-4000-8000-0000000000f1'),
    'Fake worship', 'Staff read the frame');
select throws_ok(
    $$insert into public.plan_program_items (plan_id, start_time, title)
      values ('99999999-0000-4000-8000-000000000204', '11:00', 'Fake')$$,
    '42501', null, 'Staff cannot add a row');
delete from public.plan_program_items where id = '77777777-0000-4000-8000-0000000000f1';
select is(
    (select count(*)::int from public.plan_program_items where id = '77777777-0000-4000-8000-0000000000f1'),
    1, 'Staff cannot delete a row');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
delete from public.plans where id = '99999999-0000-4000-8000-000000000204';
select is(
    (select count(*)::int from public.plan_program_items where id = '77777777-0000-4000-8000-0000000000f1'),
    0, 'deleting the plan deletes its frame');
reset role;
select ok(
    (select count(*) from audit.log where table_name = 'public.plan_program_items'
        and record_id = '77777777-0000-4000-8000-0000000000f1') >= 3,
    'frame changes are in the audit log');

select * from finish();
rollback;
