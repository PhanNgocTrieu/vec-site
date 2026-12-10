-- 004-members T035 (spec v1.5 US4, plan D32): milestones.manage and my_milestones().
-- Fake data: deacon@ (Core Team, person …01 An, 3 milestones), leader@ (person …03 Long,
-- 1 milestone), secretary@ (person …02 Bích), the fake Media account has no person record.
begin;
select plan(14);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role anon;
select throws_ok('select * from public.my_milestones()', '42501', null, 'anon cannot call my_milestones()');
reset role;

-- Core Team marks, edits and removes milestones without approval.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.milestones (id, person_id, type_code, occurred_on, precision)
      values ('eeeeeeee-0000-4000-8000-000000000035', 'bbbbbbbb-0000-4000-8000-000000000013',
              'believed', '2024-03-01', 'month')$$,
    'Core Team marks a milestone');
select lives_ok(
    $$update public.milestones set note = 'Ghi chú giả' where id = 'eeeeeeee-0000-4000-8000-000000000035'$$,
    'Core Team edits it');
select is(
    (select note from public.milestones where id = 'eeeeeeee-0000-4000-8000-000000000035'),
    'Ghi chú giả', 'the edit is saved');

-- Secretary and System admin no longer mark milestones; the Secretary no longer edits types.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok(
    $$insert into public.milestones (person_id, type_code, occurred_on)
      values ('bbbbbbbb-0000-4000-8000-000000000013', 'joined', '2024-05-01')$$,
    '42501', null, 'Secretary cannot mark a milestone');
update public.milestones set note = 'Secretary' where id = 'eeeeeeee-0000-4000-8000-000000000035';
select throws_ok(
    $$insert into public.milestone_types (code, name_en, name_vi) values ('fake_t035', 'Fake', 'Giả')$$,
    '42501', null, 'Secretary cannot add milestone types');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select throws_ok(
    $$insert into public.milestones (person_id, type_code, occurred_on)
      values ('bbbbbbbb-0000-4000-8000-000000000013', 'joined', '2024-05-01')$$,
    '42501', null, 'System admin cannot mark a milestone');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$insert into public.milestones (person_id, type_code, occurred_on)
      values ('bbbbbbbb-0000-4000-8000-000000000004', 'joined', '2024-05-01')$$,
    '42501', null, 'a group lead cannot mark a milestone, even for their own member');
reset role;
select is(
    (select note from public.milestones where id = 'eeeeeeee-0000-4000-8000-000000000035'),
    'Ghi chú giả', 'the Secretary''s update changed nothing');

-- Removal by Core Team, logged with them as the actor.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
delete from public.milestones where id = 'eeeeeeee-0000-4000-8000-000000000035';
reset role;
select is(
    (select array_agg(action order by id)::text from audit.log
     where table_name = 'public.milestones' and record_id = 'eeeeeeee-0000-4000-8000-000000000035'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000002'),
    '{insert,update,delete}', 'audit: Core Team''s insert, edit and removal');

-- My milestones: each user reads only their own record's milestones.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select results_eq(
    'select type_code, occurred_on::text, precision from public.my_milestones()',
    $$values ('believed', '2008-01-01', 'year'), ('baptized', '2009-04-12', 'day'),
             ('joined', '2017-06-01', 'month')$$,
    'deacon (An): their own three milestones, oldest first');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is_empty(
    $$select 1 from public.milestones where person_id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
    'a group lead cannot read others'' milestones outside their group');
select results_eq(
    'select type_code from public.my_milestones()',
    $$values ('baptized')$$,
    'group lead (Long): their own milestone through my_milestones()');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is_empty('select 1 from public.my_milestones()', 'no person record: nothing');
reset role;

select * from finish();
rollback;
