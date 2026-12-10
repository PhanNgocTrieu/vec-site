-- 004-members T033 (spec US14, plan D29): every admin user edits the basic details of
-- their own person record through update_my_person(), without approval and with an
-- audit entry. Fake data: leader@ (…03) is linked to Lê Hoàng Long (…03); pastoral@
-- (…01) has no person record.
begin;
select plan(16);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

create temp table v (version int);
insert into v select version from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000003';
grant select on v to authenticated;

set local role anon;
select throws_ok($$select public.update_my_person('{"phone": "0900"}', 1)$$,
    '42501', null, 'anon cannot call it');
reset role;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok($$select public.update_my_person('{"phone": "0900"}', 1)$$,
    'P0002', null, 'an account without a person record is refused');
select is((select count(*)::int from public.my_person()), 0, 'my_person(): no row without a record');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is((select full_name from public.my_person()), 'Lê Hoàng Long', 'my_person(): the own record');
select throws_ok(
    $$select public.update_my_person('{"phone": "0911 222 333"}', (select version from v) - 1)$$,
    '40001', null, 'a stale form is refused');
select throws_ok(
    $$select public.update_my_person('{"faith": "non_believer"}', (select version from v))$$,
    '22023', null, 'faith is not a self-service field');
select throws_ok(
    $$select public.update_my_person('{"activity": "moved_away"}', (select version from v))$$,
    '22023', null, 'activity is not a self-service field');
select throws_ok(
    $$select public.update_my_person('{"note": "x"}', (select version from v))$$,
    '22023', null, 'the note is not a self-service field');
select throws_ok(
    $$select public.update_my_person('{"household_id": null}', (select version from v))$$,
    '22023', null, 'the household is not a self-service field');
select throws_ok(
    $$select public.update_my_person('{"email": "not-an-email"}', (select version from v))$$,
    '23514', null, 'an invalid email is refused');
select throws_ok(
    $$select public.update_my_person('{"phone": 5}', (select version from v))$$,
    '22023', null, 'values must be text');
select is(
    public.update_my_person('{"phone": "0911 222 333", "address": "  "}', (select version from v)),
    (select version from v) + 1, 'the leader changes their phone and clears the address');
select throws_ok('update public.people set phone = $$1$$ where id = $$bbbbbbbb-0000-4000-8000-000000000003$$',
    '42501', null, 'direct updates of people stay closed');
reset role;

select is(
    (select phone || '|' || coalesce(address, 'null') from public.people
     where id = 'bbbbbbbb-0000-4000-8000-000000000003'),
    '0911 222 333|null', 'the record changed at once');
select is(
    (select count(*)::int from public.member_change_requests
     where person_id = 'bbbbbbbb-0000-4000-8000-000000000003' and status = 'pending'),
    0, 'no change request is created');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.people' and record_id = 'bbbbbbbb-0000-4000-8000-000000000003'
       and action = 'update' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000003'),
    1, 'the change is in the audit log with the user as actor');

select * from finish();
rollback;
