-- Deleting a member (migration delete_member, spec decision 73).
-- Accounts: deacon …02 (Core Team, linked to Nguyễn Văn An bbbb…01), staff …04.
-- Fund …101, account …201 (fake-data/seed/10-finance.sql), group dddd…01.
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

insert into public.people (id, full_name, faith) values
    ('dddddddd-0000-4000-8000-0000000000e1', 'Fake Delete Me', 'believer');
insert into public.group_members (group_id, person_id, role) values
    ('dddddddd-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-0000000000e1', 'member');
insert into public.person_milestones (person_id, content) values
    ('dddddddd-0000-4000-8000-0000000000e1', 'Fake milestone');
insert into public.finance_transactions
    (id, occurred_on, kind, fund_id, account_id, amount, donor_person_id) values
    ('dddddddd-0000-4000-8000-0000000000f1', '2026-11-02', 'income',
     'eeeeeeee-0000-4000-8000-000000000101', 'eeeeeeee-0000-4000-8000-000000000201', 111000,
     'dddddddd-0000-4000-8000-0000000000e1'),
    ('dddddddd-0000-4000-8000-0000000000f2', '2026-11-02', 'income',
     'eeeeeeee-0000-4000-8000-000000000101', 'eeeeeeee-0000-4000-8000-000000000201', 222000,
     'dddddddd-0000-4000-8000-0000000000e1');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$select public.void_transaction('dddddddd-0000-4000-8000-0000000000f2', 'Fake mistake', 1)$$,
    'one of the donations is voided');
select throws_ok(
    $$update public.finance_transactions set donor_person_id = null
       where id = 'dddddddd-0000-4000-8000-0000000000f2'$$,
    '55000', null, 'a voided entry keeps its donor while the person exists');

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
select is((select array_agg(amount order by amount) from public.finance_transactions
           where id in ('dddddddd-0000-4000-8000-0000000000f1', 'dddddddd-0000-4000-8000-0000000000f2')
             and donor_person_id is null),
    array[111000, 222000]::bigint[], 'donations keep their amount, without a donor');
select ok((select voided_at is not null and void_reason = 'Fake mistake' from public.finance_transactions
           where id = 'dddddddd-0000-4000-8000-0000000000f2'), 'the voided one stays voided');
select throws_ok(
    $$update public.finance_transactions set amount = 1
       where id = 'dddddddd-0000-4000-8000-0000000000f2'$$,
    '55000', null, 'and still cannot change');
select is((select count(*)::int from audit.log
           where table_name = 'public.people' and action = 'delete'
             and record_id::text = 'dddddddd-0000-4000-8000-0000000000e1'), 1, 'the audit log has the deletion');
select is((select count(*)::int from public.people
           where id = 'dddddddd-0000-4000-8000-0000000000e1'), 0, 'the record is gone');

select * from finish();
rollback;
