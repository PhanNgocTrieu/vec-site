-- Org chart (owner, 2026-12-26): a leader is a member or a typed name; Core Team sets who
-- oversees a department; Staff only read; the System admin names are readable.
-- Accounts: deacon …02 (Core Team), staff …04.
begin;
select plan(8);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.role_id() returns uuid language sql as $$
    select id from public.church_roles where chart_level = 'core_team';
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.leader_assignments (id, role_id, person_other)
      values ('99999999-0000-4000-8000-0000000000e1', pg_temp.role_id(), 'Fake Guest Leader')$$,
    'Core Team appoints someone outside the member list');
select throws_ok(
    $$insert into public.leader_assignments (role_id) values (pg_temp.role_id())$$,
    '23514', null, 'a leader has a member or a name');
select throws_ok(
    $$update public.leader_assignments set person_id = (select id from public.people limit 1)
       where id = '99999999-0000-4000-8000-0000000000e1'$$,
    '23514', null, 'not both');
update public.groups set overseer_id = '99999999-0000-4000-8000-0000000000e1'
 where name_en = 'Media Team';
select is((select overseer_id from public.groups where name_en = 'Media Team'),
    '99999999-0000-4000-8000-0000000000e1'::uuid, 'Core Team sets who oversees');
select ok((select count(*) from public.org_chart_admins()) >= 1, 'the System admin names are listed');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
update public.groups set overseer_id = null where name_en = 'Media Team';
select is((select overseer_id from public.groups where name_en = 'Media Team'),
    '99999999-0000-4000-8000-0000000000e1'::uuid, 'Staff cannot change who oversees');
select ok((select count(*) from public.org_chart_admins()) >= 1, 'Staff read the names too');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
delete from public.leader_assignments where id = '99999999-0000-4000-8000-0000000000e1';
select is((select overseer_id from public.groups where name_en = 'Media Team'), null,
    'ending the appointment clears it');

select * from finish();
rollback;
