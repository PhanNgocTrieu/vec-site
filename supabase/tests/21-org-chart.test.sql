-- Org chart (owner, 2026-12-26): a leader is a member or a typed name; Head Unit and Core
-- Team Leader (org_chart.manage) set who oversees a department and the order, Core Team does
-- not; Staff only read; the System admin names are readable.
-- Head Unit is made of positions; a new person goes to the end of the list.
-- Accounts: pastoral …01 (Head Unit), deacon …02 (Core Team), staff …04, coreleader …13.
begin;
select plan(20);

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
select is(
    (select chart_order from public.leader_assignments where id = '99999999-0000-4000-8000-0000000000e1'),
    (select max(chart_order) from public.leader_assignments), 'they go to the end of the list');
select throws_ok(
    $$insert into public.leader_assignments (role_id, person_other, chart_order)
      values (pg_temp.role_id(), 'Fake Guest Two', 1)$$,
    '42501', null, 'Core Team does not choose the place of a new person');
select is(
    (select count(*) from public.church_roles where chart_level = 'head_unit'
        and name_en in ('Senior Pastor', 'Assistant Pastor', 'Co-worker Pastor')),
    3::bigint, 'Head Unit has its three positions');
select throws_ok(
    $$insert into public.leader_assignments (role_id) values (pg_temp.role_id())$$,
    '23514', null, 'a leader has a member or a name');
select throws_ok(
    $$update public.leader_assignments set person_id = (select id from public.people limit 1)
       where id = '99999999-0000-4000-8000-0000000000e1'$$,
    '23514', null, 'not both');
select throws_ok(
    $$update public.groups set overseer_id = '99999999-0000-4000-8000-0000000000e1'
       where name_en = 'Media Team'$$,
    '42501', null, 'Core Team does not set who oversees');
select throws_ok(
    $$update public.leader_assignments set chart_order = 5
       where id = '99999999-0000-4000-8000-0000000000e1'$$,
    '42501', null, 'nor the order of the boxes');
select lives_ok(
    $$update public.groups set name_en = name_en where name_en = 'Media Team'$$,
    'Core Team still edits the group');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select lives_ok(
    $$update public.leader_assignments set chart_order = 5
       where id = '99999999-0000-4000-8000-0000000000e1'$$,
    'Core Team Leader orders the boxes');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok(
    $$update public.groups set overseer_id = null where name_en = 'Media Team'$$,
    'Head Unit clears who oversees');
update public.groups set overseer_id = '99999999-0000-4000-8000-0000000000e1'
 where name_en = 'Media Team';
select is((select overseer_id from public.groups where name_en = 'Media Team'),
    '99999999-0000-4000-8000-0000000000e1'::uuid, 'Head Unit sets who oversees');
select ok((select count(*) from public.org_chart_admins()) >= 1, 'the System admin names are listed');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
update public.groups set overseer_id = null where name_en = 'Media Team';
select is((select overseer_id from public.groups where name_en = 'Media Team'),
    '99999999-0000-4000-8000-0000000000e1'::uuid, 'Staff cannot change who oversees');
select ok((select count(*) from public.org_chart_admins()) >= 1, 'Staff read the names too');

select is_empty(
    $$update public.leader_assignments set is_leader = false where is_leader returning id$$,
    'Staff cannot change who leads');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$update public.leader_assignments set is_leader = true
       where id = '99999999-0000-4000-8000-0000000000e1'$$,
    '23514', null, 'a leader leads a department or cell group');
update public.leader_assignments set group_id = (select id from public.groups where name_en = 'Media Team')
 where id = '99999999-0000-4000-8000-0000000000e1';
select lives_ok(
    $$update public.leader_assignments set is_leader = true
       where id = '99999999-0000-4000-8000-0000000000e1'$$,
    'Core Team marks the leader of a department');
update public.leader_assignments set group_id = (select id from public.groups where name_en = 'Worship Team')
 where id = '99999999-0000-4000-8000-0000000000e1';
select is((select is_leader from public.leader_assignments where id = '99999999-0000-4000-8000-0000000000e1'),
    false, 'moved to another department, they do not lead it');
delete from public.leader_assignments where id = '99999999-0000-4000-8000-0000000000e1';
select is((select overseer_id from public.groups where name_en = 'Media Team'), null,
    'Core Team ends the appointment: that clears it');

select * from finish();
rollback;
