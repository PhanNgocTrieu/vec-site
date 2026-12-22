-- Milestones of a person: members.view reads, members.manage adds, changes and deletes; a
-- milestone needs text; deleting a person deletes theirs.
-- Accounts: deacon …02 (members.manage), staff …04 (members.view only).
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.person_milestones (id, person_id, content, happened_on)
      values ('66666666-0000-4000-8000-0000000000a1', 'bbbbbbbb-0000-4000-8000-000000000004', 'Gia nhập Hội Thánh (giả)', '2020-05-01')$$,
    'A member manager adds a milestone');
select throws_ok(
    $$insert into public.person_milestones (person_id, content)
      values ('bbbbbbbb-0000-4000-8000-000000000004', '   ')$$,
    '23514', null, 'a milestone needs text');
select lives_ok(
    $$update public.person_milestones set content = 'Báp-têm (giả)' where id = '66666666-0000-4000-8000-0000000000a1'$$,
    'and changes it');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select count(*)::int from public.person_milestones where person_id = 'bbbbbbbb-0000-4000-8000-000000000004'),
    1, 'Staff read the milestones');
select throws_ok(
    $$insert into public.person_milestones (person_id, content)
      values ('bbbbbbbb-0000-4000-8000-000000000004', 'Fake')$$,
    '42501', null, 'Staff cannot add one');
update public.person_milestones set content = 'Changed' where id = '66666666-0000-4000-8000-0000000000a1';
select is(
    (select content from public.person_milestones where id = '66666666-0000-4000-8000-0000000000a1'),
    'Báp-têm (giả)', 'Staff cannot change one');
delete from public.person_milestones where id = '66666666-0000-4000-8000-0000000000a1';
select is(
    (select count(*)::int from public.person_milestones where id = '66666666-0000-4000-8000-0000000000a1'),
    1, 'Staff cannot delete one');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$delete from public.person_milestones where id = '66666666-0000-4000-8000-0000000000a1'$$,
    'A member manager deletes one');
reset role;
select is(
    (select count(*)::int from audit.log where table_name = 'public.person_milestones'
        and record_id = '66666666-0000-4000-8000-0000000000a1'),
    3, 'every change is in the audit log');

select * from finish();
rollback;
