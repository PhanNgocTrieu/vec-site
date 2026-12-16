-- 001-foundation T008: lookup tables for positions, responsibilities and permissions.
-- Matrix as of 004 T019 (spec 001 v0.4, plan 004 section 11.2).
begin;
select plan(25);

-- Structure
select has_table('public', 'positions', 'positions table exists');
select has_table('public', 'responsibilities', 'responsibilities table exists');
select has_table('public', 'permissions', 'permissions table exists');
select has_table('public', 'position_permissions', 'position_permissions table exists');
select has_table('public', 'responsibility_permissions', 'responsibility_permissions table exists');

select ok(
    (select bool_and(relrowsecurity) from pg_class
     where oid in ('public.positions'::regclass, 'public.responsibilities'::regclass,
                   'public.permissions'::regclass, 'public.position_permissions'::regclass,
                   'public.responsibility_permissions'::regclass)),
    'RLS is enabled on all five tables'
);

-- Initial data matches plan 3.2
select set_eq(
    'select code from public.positions',
    array['pastoral_team', 'core_team_leader', 'deacon', 'leader', 'staff'],
    '5 positions'
);
select set_eq(
    'select code from public.responsibilities',
    array['treasurer', 'secretary', 'media', 'offering_counter', 'system_admin'],
    '5 responsibilities'
);
select set_eq(
    'select code from public.permissions',
    array['admin.access', 'users.manage', 'titles.manage', 'audit.view',
          'members.view', 'members.view_led', 'members.lookup', 'members.manage',
          'members.import', 'members.erase', 'groups.view', 'groups.manage',
          'org_chart.view', 'org_chart.manage', 'pastoral_notes.access',
          'groups.manage_reporting', 'my_groups.access', 'member_changes.review',
          'groups.comment_all', 'milestone_types.manage', 'milestones.manage',
          'member_changes.request', 'members.create',
          -- 006 T001
          'finance.view', 'finance.summary', 'finance.record', 'finance.manage_funds',
          'finance.manage_categories', 'finance.reopen', 'offering_counts.enter',
          'expense_requests.create', 'expense_requests.review', 'finance.comment',
          -- 005 T001
          'attendance.view_all', 'attendance.view_reporting', 'attendance.record_sunday',
          'attendance.configure', 'newcomers.view', 'newcomers.manage',
          'events.manage_all', 'events.manage_public',
          -- 009 T001
          'ministries.manage_all', 'ministries.manage_reporting',
          'visits.manage_all', 'visits.manage_reporting'],
    '45 permissions (001, 004, 006, 005, 009)'
);
select is(
    (select count(*)::int from public.positions where name_en = '' or name_vi = ''),
    0,
    'every position has English and Vietnamese names'
);

select set_eq(
    'select position_code || '':'' || permission_code from public.position_permissions',
    array[
        -- Head Unit: no users.manage since 004 T019.
        'pastoral_team:admin.access', 'pastoral_team:audit.view',
        'deacon:admin.access', 'deacon:audit.view',
        'leader:admin.access',
        -- 004
        'pastoral_team:members.view', 'pastoral_team:groups.view',
        'pastoral_team:org_chart.view', 'pastoral_team:pastoral_notes.access',
        'deacon:members.view', 'deacon:groups.view',
        'deacon:org_chart.view', 'deacon:pastoral_notes.access',
        'leader:members.view_led',
        -- 004 T019 (plan 11.2)
        'pastoral_team:members.manage', 'pastoral_team:groups.manage',
        'pastoral_team:org_chart.manage', 'pastoral_team:member_changes.review',
        'pastoral_team:groups.comment_all',
        'core_team_leader:admin.access', 'core_team_leader:audit.view',
        'core_team_leader:members.view', 'core_team_leader:groups.view',
        'core_team_leader:org_chart.view', 'core_team_leader:pastoral_notes.access',
        'core_team_leader:members.manage', 'core_team_leader:groups.manage',
        'core_team_leader:org_chart.manage', 'core_team_leader:member_changes.review',
        'core_team_leader:groups.comment_all',
        'deacon:groups.manage_reporting',
        'leader:my_groups.access',
        -- 004 T026 (plan D24): name lookup and read-only groups
        'leader:members.lookup', 'leader:groups.view',
        -- 004 T035 (plan D32): milestones
        'pastoral_team:milestones.manage', 'core_team_leader:milestones.manage',
        'deacon:milestones.manage',
        -- 004 T034 (plan D31): every change through requests
        'pastoral_team:member_changes.request', 'core_team_leader:member_changes.request',
        'deacon:member_changes.request', 'leader:member_changes.request',
        'deacon:member_changes.review',
        -- 006 T001 (plan 3.2)
        'pastoral_team:finance.view', 'pastoral_team:finance.summary',
        'pastoral_team:finance.manage_funds', 'pastoral_team:finance.reopen',
        'pastoral_team:expense_requests.create', 'pastoral_team:expense_requests.review',
        'pastoral_team:finance.comment',
        'core_team_leader:finance.view', 'core_team_leader:finance.summary',
        'core_team_leader:finance.manage_funds', 'core_team_leader:finance.reopen',
        'core_team_leader:expense_requests.create', 'core_team_leader:expense_requests.review',
        'core_team_leader:finance.comment',
        'deacon:finance.view', 'deacon:finance.summary', 'deacon:finance.manage_funds',
        'deacon:finance.reopen', 'deacon:expense_requests.create',
        'deacon:expense_requests.review',
        'leader:finance.summary', 'leader:expense_requests.create',
        'staff:admin.access', 'staff:finance.summary', 'staff:expense_requests.create',
        -- 005 T001 (plan 3.2; Personnel ranks with group leads, spec v0.8)
        'pastoral_team:attendance.view_all', 'pastoral_team:newcomers.view',
        'core_team_leader:attendance.view_all', 'core_team_leader:newcomers.view',
        'deacon:attendance.view_reporting', 'deacon:newcomers.view',
        'leader:newcomers.view', 'staff:newcomers.view',
        -- 009 T001 (plan 3.2)
        'pastoral_team:ministries.manage_all', 'pastoral_team:visits.manage_all',
        'core_team_leader:ministries.manage_all', 'core_team_leader:visits.manage_all',
        'deacon:ministries.manage_reporting', 'deacon:visits.manage_reporting'
    ],
    'position permissions match the plan'
);
select set_eq(
    $$select permission_code from public.position_permissions where position_code = 'staff'$$,
    array['admin.access', 'finance.summary', 'expense_requests.create', 'newcomers.view'],
    'staff (Personnel) has only admin access, the finance summary, expense requests (006) and newcomers (005)'
);
select set_eq(
    'select responsibility_code || '':'' || permission_code from public.responsibility_permissions',
    array[
        'treasurer:admin.access', 'secretary:admin.access', 'media:admin.access',
        'offering_counter:admin.access',
        'system_admin:admin.access', 'system_admin:users.manage',
        'system_admin:titles.manage', 'system_admin:audit.view',
        -- 004
        'treasurer:members.lookup', 'treasurer:org_chart.view',
        'secretary:members.view', 'secretary:members.create', 'secretary:members.import',
        'secretary:groups.manage', 'secretary:org_chart.view', 'secretary:org_chart.manage',
        'media:org_chart.view', 'offering_counter:org_chart.view',
        'system_admin:members.view', 'system_admin:members.create', 'system_admin:members.import',
        'system_admin:members.erase', 'system_admin:groups.manage',
        'system_admin:org_chart.view', 'system_admin:org_chart.manage',
        -- 004 T019
        'system_admin:milestone_types.manage',
        -- 004 T029
        'secretary:groups.comment_all', 'system_admin:groups.comment_all',
        -- 006 T001 (plan 3.2)
        'treasurer:finance.view', 'treasurer:finance.summary', 'treasurer:finance.record',
        'treasurer:finance.manage_funds', 'treasurer:finance.manage_categories',
        'treasurer:finance.reopen', 'treasurer:expense_requests.create',
        'treasurer:finance.comment',
        'offering_counter:offering_counts.enter', 'offering_counter:finance.summary',
        'offering_counter:expense_requests.create',
        'secretary:finance.summary', 'secretary:expense_requests.create',
        'media:finance.summary', 'media:expense_requests.create',
        'system_admin:finance.summary', 'system_admin:expense_requests.create',
        -- 005 T001 (plan 3.2)
        'secretary:attendance.view_all', 'secretary:attendance.record_sunday',
        'secretary:newcomers.view', 'secretary:newcomers.manage', 'secretary:events.manage_all',
        'media:events.manage_public', 'system_admin:attendance.configure'
    ],
    'responsibility permissions match the plan'
);

-- Constraints
select throws_ok(
    $$insert into public.permissions (code, description) values ('NoDot', 'x')$$,
    '23514',
    null,
    'permission codes must look like module.action'
);
select throws_ok(
    $$insert into public.position_permissions (position_code, permission_code) values ('pastor', 'admin.access')$$,
    '23503',
    null,
    'cannot assign a permission to an unknown position'
);

-- updated_at trigger
update public.positions set updated_at = '2000-01-01' where code = 'staff';
select ok(
    (select updated_at > '2000-01-01' from public.positions where code = 'staff'),
    'updated_at is set automatically on update'
);

-- anon: no access at all
set local role anon;
select throws_ok(
    'select * from public.positions',
    '42501',
    null,
    'anon cannot read positions'
);
select throws_ok(
    'select * from public.position_permissions',
    '42501',
    null,
    'anon cannot read position permissions'
);
reset role;

-- authenticated: read-only
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';

select is((select count(*)::int from public.positions), 5, 'signed-in user reads positions');
select is((select count(*)::int from public.responsibility_permissions), 52, 'signed-in user reads responsibility permissions');
select throws_ok(
    $$insert into public.positions (code, name_en, name_vi, sort_order) values ('boss', 'Boss', 'Sếp', 99)$$,
    '42501',
    null,
    'signed-in user cannot add a position'
);
select throws_ok(
    $$update public.positions set name_en = 'X' where code = 'staff'$$,
    '42501',
    null,
    'signed-in user cannot rename a position'
);
select throws_ok(
    $$insert into public.position_permissions (position_code, permission_code) values ('staff', 'users.manage')$$,
    '42501',
    null,
    'signed-in user cannot grant a permission to a position'
);
select throws_ok(
    $$insert into public.responsibility_permissions (responsibility_code, permission_code) values ('media', 'users.manage')$$,
    '42501',
    null,
    'signed-in user cannot grant a permission to a responsibility'
);
select throws_ok(
    $$delete from public.permissions where code = 'audit.view'$$,
    '42501',
    null,
    'signed-in user cannot delete a permission'
);
reset role;

select * from finish();
rollback;
