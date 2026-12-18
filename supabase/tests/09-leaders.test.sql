-- Roles and the leader team (spec 3.2, 3.5; decision 20): Staff read, Head Unit / Core
-- Team / System admin write; a role in use is not deleted; changes are audited.
-- Accounts: deacon …02 (Core Team), staff …04.
begin;
select plan(10);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from public.church_roles), 5, 'Staff reads the roles');
select ok((select count(*) from public.leader_assignments) >= 3, 'Staff reads the leader team');
select throws_ok(
    $$insert into public.church_roles (name_en) values ('Fake role')$$,
    '42501', null, 'Staff does not add roles');
select is_empty(
    $$delete from public.leader_assignments returning id$$,
    'Staff does not remove leaders');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.church_roles (id, name_en, name_vi, sort_order)
      values ('99999999-0000-4000-8000-0000000000f1', 'Fake elder', 'Trưởng lão (giả)', 60)$$,
    'Core Team adds a role');
select lives_ok(
    $$insert into public.leader_assignments (id, role_id, person_id, title)
      values ('99999999-0000-4000-8000-0000000000f2', '99999999-0000-4000-8000-0000000000f1',
              'bbbbbbbb-0000-4000-8000-000000000005', 'Fake title')$$,
    'Core Team appoints a member to it');
select throws_ok(
    $$delete from public.church_roles where id = '99999999-0000-4000-8000-0000000000f1'$$,
    '23503', null, 'a role in use is not deleted');
select throws_ok(
    $$insert into public.church_roles (name_en, name_vi) values ('  ', '')$$,
    '23514', null, 'a role needs a name');
select isnt_empty(
    $$delete from public.leader_assignments where id = '99999999-0000-4000-8000-0000000000f2' returning id$$,
    'Core Team ends an appointment');

reset role;
select is(
    (select count(*)::int from audit.log where table_name = 'public.leader_assignments'
       and record_id::text = '99999999-0000-4000-8000-0000000000f2'),
    2, 'the appointment and its end are in the audit log');

select * from finish();
rollback;
