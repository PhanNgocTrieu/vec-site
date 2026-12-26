-- Permissions per role (spec-structure.md section 4) and the safety net around them:
-- RLS on every table, nothing for anon.
-- Fake accounts (fake-data/seed/01-users.sql): pastoral …01 (Head Unit), deacon …02
-- (Core Team), leader …03 and staff …04 (Staff), sysadmin …09 (System admin),
-- coreleader …13 (Core Team Leader), disabled …11.
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

select is(
    (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
    0, 'every public table has RLS');

select is(
    (select count(*)::int from information_schema.role_table_grants
      where table_schema = 'public' and grantee = 'anon'),
    0, 'anon holds no table-wide privilege');
select is(
    (select count(*)::int from information_schema.column_privileges
      where table_schema = 'public' and grantee = 'anon'),
    0, 'anon reads no column of any table');

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select set_eq('select public.my_permissions()',
    array['admin.access', 'members.view', 'members.manage', 'groups.view', 'groups.manage',
          'plans.view', 'plans.manage', 'finance.view', 'finance.record',
          'finance.manage_funds', 'finance.manage_categories', 'expense_requests.create',
          'expense_requests.review', 'documents.view', 'documents.manage',
          'content.manage', 'sermons.view', 'sermons.manage', 'org_chart.manage']::text[],
    'Head Unit: everything except Settings');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select set_eq('select public.my_permissions()',
    (select array_agg(permission_code) from public.position_permissions
      where position_code = 'pastoral_team'),
    'Core Team Leader: the same as Head Unit');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select set_eq('select public.my_permissions()',
    (select array_agg(permission_code) from public.position_permissions
      where position_code = 'pastoral_team' and permission_code <> 'org_chart.manage'),
    'Core Team: the same as Head Unit, without the org chart');
select ok(not public.has_permission('users.manage'), 'Core Team does not manage users');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select set_eq('select public.my_permissions()',
    array['admin.access', 'members.view', 'groups.view', 'plans.view', 'finance.view',
          'expense_requests.create', 'documents.view', 'content.manage', 'sermons.view']::text[],
    'Staff (group lead): reads Management, sends expense requests');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select set_eq('select public.my_permissions()',
    (select array_agg(permission_code) from public.position_permissions
      where position_code = 'leader'),
    'Staff (personnel): the same as a group lead');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select set_eq('select public.my_permissions()',
    (select array_agg(code) from public.permissions),
    'System admin: every permission');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000014');
select set_eq('select public.my_permissions()',
    (select array_agg(code) from public.permissions where code <> 'users.manage_admins'),
    'Sub-admin: every permission except managing System admins');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000011');
select is((select count(*)::int from public.my_permissions()), 0,
    'a disabled account has no permission');

select is((select array_agg(code order by code) from public.responsibilities),
    array['sub_admin', 'system_admin'], 'the responsibilities are System admin and Sub-admin');

select * from finish();
rollback;
