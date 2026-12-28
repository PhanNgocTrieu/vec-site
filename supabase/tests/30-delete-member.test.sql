-- Deleting a member (migration delete_member, spec decision 73).
-- Accounts: deacon …02 (Core Team, linked to Nguyễn Văn An bbbb…01), staff …04.
-- Group dddd…01.
begin;
select plan(8);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

insert into public.people (id, full_name, faith) values
    ('dddddddd-0000-4000-8000-0000000000e1', 'Fake Delete Me', 'believer');
insert into public.group_members (group_id, person_id, role) values
    ('dddddddd-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-0000000000e1', 'member');
insert into public.person_milestones (person_id, content) values
    ('dddddddd-0000-4000-8000-0000000000e1', 'Fake milestone');
set local role authenticated;
-- Staff only read.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is_empty(
    $$delete from public.people where id = 'dddddddd-0000-4000-8000-0000000000e1' returning id$$,
    'Staff deletes no one');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is_empty(
    $$delete from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000001' returning id$$,
    'a record linked to an admin account stays');
select isnt_empty(
    $$delete from public.people where id = 'dddddddd-0000-4000-8000-0000000000e1' returning id$$,
    'Core Team deletes an active member');

reset role;
select is((select count(*)::int from public.people
           where profile_id = 'aaaaaaaa-0000-4000-8000-000000000002'), 1, 'the account keeps its person');
select is((select count(*)::int from public.group_members
           where person_id = 'dddddddd-0000-4000-8000-0000000000e1'), 0, 'out of the groups');
select is((select count(*)::int from public.person_milestones
           where person_id = 'dddddddd-0000-4000-8000-0000000000e1'), 0, 'milestones are gone');
select is((select count(*)::int from audit.log
           where table_name = 'public.people' and action = 'delete'
             and record_id::text = 'dddddddd-0000-4000-8000-0000000000e1'), 1, 'the audit log has the deletion');
select is((select count(*)::int from public.people
           where id = 'dddddddd-0000-4000-8000-0000000000e1'), 0, 'the record is gone');

select * from finish();
rollback;
