-- Settings → Users: removing a user (spec-structure.md 3.6, decision 9.5). Only System admin
-- removes; the Auth account goes, records they made stay with no author.
-- Accounts: pastoral …01, leader …03 (asked for expense requests, linked to Lê Hoàng Long),
-- treasurer …05 (recorded and voided seed transactions), sysadmin …09.
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

create temporary table before_counts as
select (select count(*) from public.finance_transactions) as transactions,
       (select count(*) from public.expense_requests) as requests;
grant select on before_counts to authenticated;

set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000004')$$,
    '42501', null, 'Head Unit does not remove users');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select throws_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000009')$$,
    '42501', null, 'nobody removes themselves');
select throws_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-0000000000ff')$$,
    'P0002', null, 'an unknown user is reported');

select lives_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000005')$$,
    'System admin removes someone who recorded and voided transactions');
select lives_ok(
    $$select public.remove_user('aaaaaaaa-0000-4000-8000-000000000003')$$,
    'System admin removes someone who asked for expense requests');
select lives_ok('set constraints all immediate', 'the user-manager rule still holds');

reset role;

select is((select count(*)::int from public.profiles
           where id in ('aaaaaaaa-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000003')),
          0, 'their profiles are gone');
select is((select count(*)::int from auth.users
           where id in ('aaaaaaaa-0000-4000-8000-000000000005', 'aaaaaaaa-0000-4000-8000-000000000003')),
          0, 'their Auth accounts are gone (they cannot sign in)');
select is((select count(*) from public.finance_transactions), (select transactions from before_counts),
          'every transaction stays');
select is(
    (select row(voided_at is not null, voided_by, created_by)::text from public.finance_transactions
      where void_reason = 'Nhập trùng với khoản ngày 10/11.'),
    row(true, null::uuid, null::uuid)::text, 'a voided transaction stays voided, with no author');
select is(
    (select row(status, requested_by)::text from public.expense_requests
      where id = 'eeeeeeee-0000-4000-8000-000000000601'),
    (select row(status, null::uuid)::text from public.expense_requests
      where id = 'eeeeeeee-0000-4000-8000-000000000601'),
    'an expense request stays, with no requester');
select is((select profile_id from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000003'),
          null::uuid, 'their person record stays, no longer linked');
select is(
    (select count(*)::int from audit.log
      where table_name = 'public.profiles' and action = 'delete'
        and record_id = 'aaaaaaaa-0000-4000-8000-000000000005'
        and actor_id = 'aaaaaaaa-0000-4000-8000-000000000009'),
    1, 'the audit log keeps who removed them');

select * from finish();
rollback;
