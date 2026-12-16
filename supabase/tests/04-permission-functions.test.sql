-- 001-foundation T011: my_permissions(), has_permission(), activate_current_user().
-- Uses the fake accounts from fake-data/seed (see fake-data/README.md).
-- The per-account matrix follows 004 T019 (spec 001 v0.4, plan 004 section 11.2).
begin;
select plan(31);

-- pastoral
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'audit.view', 'members.view', 'groups.view', 'org_chart.view', 'pastoral_notes.access', 'members.manage', 'groups.manage', 'org_chart.manage', 'member_changes.review', 'groups.comment_all', 'milestones.manage', 'member_changes.request', 'finance.view', 'finance.summary', 'finance.manage_funds', 'finance.reopen', 'expense_requests.create', 'expense_requests.review', 'finance.comment', 'attendance.view_all', 'newcomers.view', 'ministries.manage_all', 'visits.manage_all']::text[], 'pastoral (Head Unit): permissions, no users.manage');
reset role;

-- Core Team Leader
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000013", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'audit.view', 'members.view', 'groups.view', 'org_chart.view', 'pastoral_notes.access', 'members.manage', 'groups.manage', 'org_chart.manage', 'member_changes.review', 'groups.comment_all', 'milestones.manage', 'member_changes.request', 'finance.view', 'finance.summary', 'finance.manage_funds', 'finance.reopen', 'expense_requests.create', 'expense_requests.review', 'finance.comment', 'attendance.view_all', 'newcomers.view', 'ministries.manage_all', 'visits.manage_all']::text[], 'core team leader: permissions');
reset role;

-- deacon
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'audit.view', 'members.view', 'groups.view', 'org_chart.view', 'pastoral_notes.access', 'groups.manage_reporting', 'milestones.manage', 'member_changes.request', 'member_changes.review', 'finance.view', 'finance.summary', 'finance.manage_funds', 'finance.reopen', 'expense_requests.create', 'expense_requests.review', 'attendance.view_reporting', 'newcomers.view', 'ministries.manage_reporting', 'visits.manage_reporting']::text[], 'deacon (Core Team): permissions');
reset role;

-- leader
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'members.view_led', 'my_groups.access', 'member_changes.request', 'members.lookup', 'groups.view', 'finance.summary', 'expense_requests.create', 'newcomers.view']::text[], 'leader (group lead / deputy): permissions, no org chart');
reset role;

-- staff (no responsibility; has Deacon title)
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'finance.summary', 'expense_requests.create', 'newcomers.view']::text[], 'staff (Personnel, no responsibility; has Deacon title): admin, finance summary, expense requests (006), newcomers (005)');
reset role;

-- treasurer
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'members.view_led', 'my_groups.access', 'member_changes.request', 'members.lookup', 'groups.view', 'org_chart.view', 'finance.view', 'finance.summary', 'finance.record', 'finance.manage_funds', 'finance.manage_categories', 'finance.reopen', 'expense_requests.create', 'finance.comment', 'newcomers.view']::text[], 'treasurer (Leader position): permissions, org chart through Treasurer');
reset role;

-- secretary
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'members.view', 'members.create', 'members.import', 'groups.manage', 'org_chart.view', 'org_chart.manage', 'groups.comment_all', 'finance.summary', 'expense_requests.create', 'attendance.view_all', 'attendance.record_sunday', 'newcomers.view', 'newcomers.manage', 'events.manage_all']::text[], 'secretary: permissions');
reset role;

-- media
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'org_chart.view', 'finance.summary', 'expense_requests.create', 'newcomers.view', 'events.manage_public']::text[], 'media: permissions');
reset role;

-- counter
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000008", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'org_chart.view', 'offering_counts.enter', 'finance.summary', 'expense_requests.create', 'newcomers.view']::text[], 'counter: permissions');
reset role;

-- sysadmin
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'users.manage', 'titles.manage', 'audit.view', 'members.view', 'members.create', 'members.import', 'members.erase', 'groups.manage', 'org_chart.view', 'org_chart.manage', 'milestone_types.manage', 'groups.comment_all', 'finance.summary', 'expense_requests.create', 'newcomers.view', 'attendance.configure']::text[], 'sysadmin: permissions');
reset role;

-- multi
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000010", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array['admin.access', 'org_chart.view', 'offering_counts.enter', 'finance.summary', 'expense_requests.create', 'newcomers.view', 'events.manage_public']::text[], 'multi: permissions');
reset role;

-- disabled
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array[]::text[], 'disabled: permissions');
reset role;

-- invited (before first sign-in)
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000012", "role": "authenticated"}';
select set_eq('select public.my_permissions()', array[]::text[], 'invited (before first sign-in): permissions');
reset role;

-- has_permission
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select ok(not public.has_permission('users.manage'), 'pastoral (Head Unit) does not manage users');
select ok(not public.has_permission('titles.manage'), 'pastoral does not have titles.manage');
select ok(not public.has_permission('milestone_types.manage'), 'pastoral (Head Unit) does not edit shared configuration');
select ok(not public.has_permission('no.such'), 'unknown permission is false');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select ok(not public.has_permission('members.view'), 'staff without responsibility does not see members, despite Deacon title');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select ok(not public.has_permission('audit.view'), 'disabled deacon loses audit.view');
reset role;

-- Not signed in: authenticated role without a user id has nothing
set local role authenticated;
set local request.jwt.claims = '{"role": "authenticated"}';
select is_empty('select public.my_permissions()', 'no user id: no permissions');
reset role;

-- anon cannot call the functions at all
set local role anon;
select throws_ok('select public.my_permissions()', '42501', null, 'anon cannot call my_permissions');
select throws_ok($$select public.has_permission('admin.access')$$, '42501', null, 'anon cannot call has_permission');
select throws_ok('select public.activate_current_user()', '42501', null, 'anon cannot call activate_current_user');
reset role;

-- Changes take effect on the next call (no caching in tokens)
insert into public.user_responsibilities (user_id, responsibility_code)
    values ('aaaaaaaa-0000-4000-8000-000000000004', 'media');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select ok(public.has_permission('org_chart.view'), 'staff gains org_chart.view as soon as Media is assigned');
reset role;
update public.profiles set position_code = 'pastoral_team' where id = 'aaaaaaaa-0000-4000-8000-000000000003';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select ok(public.has_permission('members.manage'), 'leader promoted to Head Unit gains members.manage');
reset role;

-- activate_current_user
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000012", "role": "authenticated"}';
select is(public.activate_current_user(), 'active', 'invited user is activated on first sign-in');
select set_eq('select public.my_permissions()', array['admin.access', 'members.view_led', 'my_groups.access', 'member_changes.request', 'members.lookup', 'groups.view', 'finance.summary', 'expense_requests.create', 'newcomers.view']::text[], 'activated leader now has the Leader permissions');
reset role;
select ok(
    (select activated_at is not null from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000012'),
    'activated_at is recorded'
);
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select is(public.activate_current_user(), 'disabled', 'a disabled user stays disabled');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select is(public.activate_current_user(), 'active', 'an active user stays active');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-00000000dead", "role": "authenticated"}';
select is(public.activate_current_user(), null, 'a user without a profile gets null');
reset role;

select * from finish();
rollback;
