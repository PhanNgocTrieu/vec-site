-- 004-members T005: audit rows follow the reader's permissions (plan D10). Rows about member
-- data need members.view; rows about pastoral notes need pastoral_notes.access. A System
-- admin (audit.view, members.view, no pastoral_notes.access) sees no note rows at all.
-- Only rows written in this transaction count (occurred_at = now()).
begin;
select plan(17);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- T024 adds public.member_change_requests (contact details in the changes).
-- 006 T001 adds six finance tables, shown to finance.view.
-- 005 adds attendance, newcomer and event tables, shown to their own permissions.
-- 009 adds plan and visit tables, shown to ministries.* and visits.*.
select is((select count(*)::int from audit.table_permissions
           where permission_code <> 'finance.view'
             and permission_code not like 'attendance.%' and permission_code not like 'newcomers.%'
             and permission_code not like 'events.%'
             and permission_code not like 'ministries.%' and permission_code not like 'visits.%'), 7,
    'seven member tables need an extra permission');

-- Changes: a person edit logged under the Secretary (written as the owner: since plan D31
-- records change only through approved requests), a group edit by the Secretary (no
-- personal data), and a note by the Deacon (spec v1.5: group leads have no pastoral notes).
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
update public.people set note = 'Fake audit test' where id = 'bbbbbbbb-0000-4000-8000-000000000004';
set local role authenticated;
update public.groups set description = 'Fake audit test' where id = 'dddddddd-0000-4000-8000-000000000002';
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
insert into public.pastoral_notes (person_id, body)
    values ('bbbbbbbb-0000-4000-8000-000000000004', 'Fake: audit test note');

-- System admin ------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select results_eq(
    $$select table_name from public.audit_log_entries(date_from => now())$$,
    $$values ('public.groups'), ('public.people')$$,
    'sysadmin: sees the person and group edits, not the note');
select is(
    (select user_name from public.audit_log_entries(date_from => now(), table_filter => 'public.people')),
    'Phạm Thị Hoa', 'a person row names the person it is about');
select is(
    (select count(*)::int from public.audit_log_entries(table_filter => 'public.pastoral_notes')),
    0, 'sysadmin: no note rows, even when asking for them');
select ok(
    not exists (select 1 from public.audit_log_tables() where table_name = 'public.pastoral_notes'),
    'sysadmin: notes are not offered in the table filter');
select ok(
    exists (select 1 from public.audit_log_tables() where table_name = 'public.people'),
    'sysadmin: people are offered in the table filter');
select ok(
    not exists (select 1 from public.audit_log_actors() where actor_id = 'aaaaaaaa-0000-4000-8000-000000000002'),
    'sysadmin: someone who only wrote notes is not in the actor filter');
select is(
    (select count(*)::int from audit.log where table_name = 'public.pastoral_notes'),
    0, 'sysadmin: the table itself hides note rows too');

-- Pastoral Team (audit.view, members.view, pastoral_notes.access) --------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select results_eq(
    $$select table_name from public.audit_log_entries(date_from => now())$$,
    $$values ('public.pastoral_notes'), ('public.groups'), ('public.people')$$,
    'pastoral: sees all three');
select is(
    (select user_name from public.audit_log_entries(date_from => now(), table_filter => 'public.pastoral_notes')),
    'Phạm Thị Hoa', 'a note row names the person, without the text');
select ok(
    (select not (new_data ? 'body') from public.audit_log_entries(date_from => now(), table_filter => 'public.pastoral_notes')),
    'the note row has no body');
select ok(
    exists (select 1 from public.audit_log_actors() where actor_id = 'aaaaaaaa-0000-4000-8000-000000000002'),
    'pastoral: the note writer is in the actor filter');
reset role;

-- An audit viewer without members.view sees neither people nor notes -----------------------
delete from public.responsibility_permissions
    where responsibility_code = 'system_admin' and permission_code = 'members.view';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select ok(not public.has_permission('members.view'), 'setup: sysadmin without members.view');
select results_eq(
    $$select table_name from public.audit_log_entries(date_from => now())$$,
    $$values ('public.groups')$$,
    'without members.view: only rows without personal data');
select is(
    (select count(*)::int from audit.log where table_name = 'public.people'),
    0, 'without members.view: the table hides people rows too');
reset role;

-- No audit.view: nothing -------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    'select * from public.audit_log_entries()', '42501', null, 'leader has no audit.view');
select is((select count(*)::int from audit.log), 0, 'leader: reads no audit rows directly');
reset role;

select * from finish();
rollback;
