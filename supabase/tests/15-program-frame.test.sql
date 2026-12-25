-- Program frames and the situation / goal of a plan (owner, 2026-12-22 and 2026-12-25). Core
-- Team (deacon …02, plans.manage) adds, changes, moves and deletes; Staff (…04, plans.view)
-- only read.
begin;
select plan(17);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.frame() returns uuid language sql as $$
    select id from public.plan_frames where title = 'Fake day';
$$;
create function pg_temp.order_of() returns text language sql as $$
    select string_agg(coalesce(title, '-'), ',' order by sort_order)
      from public.plan_program_items where frame_id = pg_temp.frame();
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$update public.plans set situation = 'Fake situation', goal = 'Fake goal'
      where id = '99999999-0000-4000-8000-000000000204'$$,
    'Core Team writes the situation and goal');
select lives_ok(
    $$select public.add_program_frame('99999999-0000-4000-8000-000000000204', 'Fake day')$$,
    'Core Team adds a frame');
select is(pg_temp.order_of(), '-', 'with one blank row');
select lives_ok(
    $$insert into public.plan_program_items (id, plan_id, frame_id, start_time, end_time, title)
      values ('77777777-0000-4000-8000-0000000000f1', '99999999-0000-4000-8000-000000000204',
              pg_temp.frame(), '09:00', '09:30', 'Fake ice breaker')$$,
    'and a row');
select is(pg_temp.order_of(), '-,Fake ice breaker', 'a new row goes to the end');
select is(
    public.move_program_item('77777777-0000-4000-8000-0000000000f1', true), true,
    'Core Team moves a row');
select is(pg_temp.order_of(), 'Fake ice breaker,-', 'the row went up');
select throws_ok(
    $$update public.plan_program_items set end_time = '08:00'
      where id = '77777777-0000-4000-8000-0000000000f1'$$,
    '23514', null, 'a slot cannot end before it starts');
select throws_ok(
    $$update public.plan_program_items
         set pic_group_id = (select id from public.groups limit 1),
             pic_person_id = (select id from public.people limit 1)
       where id = '77777777-0000-4000-8000-0000000000f1'$$,
    '23514', null, 'a row has one PIC');
select throws_ok(
    $$insert into public.plan_program_items (plan_id, frame_id)
      values ('99999999-0000-4000-8000-000000000202', pg_temp.frame())$$,
    '23503', null, 'a row stays in a frame of its own plan');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(pg_temp.order_of(), 'Fake ice breaker,-', 'Staff read the frame');
select throws_ok(
    $$select public.add_program_frame('99999999-0000-4000-8000-000000000204', 'Fake')$$,
    '42501', null, 'Staff cannot add a frame');
select is(
    public.move_program_item('77777777-0000-4000-8000-0000000000f1', false), false,
    'Staff cannot move a row');
delete from public.plan_frames where id = pg_temp.frame();
select is(pg_temp.order_of(), 'Fake ice breaker,-', 'Staff cannot delete a frame');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok($$delete from public.plan_frames where title = 'Fake day'$$, 'Core Team deletes it');
select is(
    (select count(*)::int from public.plan_program_items where id = '77777777-0000-4000-8000-0000000000f1'),
    0, 'deleting the frame deletes its rows');
reset role;
select ok(
    (select count(*) from audit.log where table_name = 'public.plan_program_items'
        and record_id = '77777777-0000-4000-8000-0000000000f1') >= 3,
    'row changes are in the audit log');

select * from finish();
rollback;
