-- 004-members T015 (spec US2, plan D14): System admin links an admin account to a person
-- record through link_person_account() (users.manage and members.view). Fake data: Ngô
-- Quốc Bảo (…13) has no account; media@ (…07) is not linked; leader@ (…03) is linked to
-- Lê Hoàng Long (…03).
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role anon;
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    '42501', null, 'anon cannot link');
reset role;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    '42501', null, 'secretary cannot link (no users.manage)');
select throws_ok('select * from public.unlinked_accounts()', '42501', null,
    'secretary cannot list accounts');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    '42501', null, 'Head Unit cannot link (users.manage is System admin only)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select ok(
    exists (select 1 from public.unlinked_accounts() where id = 'aaaaaaaa-0000-4000-8000-000000000007')
    and not exists (select 1 from public.unlinked_accounts() where id = 'aaaaaaaa-0000-4000-8000-000000000003'),
    'unlinked accounts: media is offered, the linked leader is not');
select lives_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', 'aaaaaaaa-0000-4000-8000-000000000007')$$,
    'System admin links media@ to Bảo');
select is(
    (select profile_id from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013'),
    'aaaaaaaa-0000-4000-8000-000000000007'::uuid, 'the record shows the account');
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000014', 'aaaaaaaa-0000-4000-8000-000000000003')$$,
    '23505', null, 'an account links to at most one person');
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-0000000000ff', 'aaaaaaaa-0000-4000-8000-000000000008')$$,
    'P0002', null, 'an unknown person is refused');
select throws_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000014', 'aaaaaaaa-0000-4000-8000-0000000000ff')$$,
    'P0002', null, 'an unknown account is refused');
select lives_ok(
    $$select public.link_person_account('bbbbbbbb-0000-4000-8000-000000000013', null)$$,
    'System admin unlinks');
reset role;
select is(
    (select profile_id from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013'),
    null, 'the record has no account again');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.people' and record_id = 'bbbbbbbb-0000-4000-8000-000000000013'
       and action = 'update' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000009'),
    2, 'link and unlink are logged under the System admin');

select * from finish();
rollback;
