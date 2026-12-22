-- The member list (search_people) returns faithful (owner, 2026-12-22), still through the RLS of
-- people: Staff (members.view) read it, nobody signed out runs the function.
-- Accounts: staff …04 (members.view). Fake people: bbbbbbbb-…01 faithful, …03 not faithful.
begin;
select plan(4);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select faithful from public.search_people(page_size => 100)
      where id = 'bbbbbbbb-0000-4000-8000-000000000001'),
    true, 'Staff see a faithful person as faithful');
select is(
    (select faithful from public.search_people(page_size => 100)
      where id = 'bbbbbbbb-0000-4000-8000-000000000003'),
    false, 'and a person who is not faithful at the moment as not');
select ok(
    (select count(*) from public.search_people(page_size => 100)) > 0,
    'Staff still read the list');

reset role;
set local role anon;
select throws_ok(
    $$select * from public.search_people()$$,
    '42501', null, 'Signed-out visitors cannot run the search');

select * from finish();
rollback;
