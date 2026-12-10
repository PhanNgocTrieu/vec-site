-- 006-finance T009: save_offering_count() writes a count and its lines in one transaction,
-- under the counter's own RLS. Fake accounts: counter …08, multi …10, secretary …06.
-- Funds of the fake seed: general …101, missions …102, building …103.
begin;
select plan(15);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;
create function pg_temp.v(n text) returns int language sql security definer as $$
    select version from public.offering_counts where id = pg_temp.id(n)
$$;
grant execute on function pg_temp.v(text) to authenticated;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
insert into ids select 'c', public.save_offering_count(null, '2025-09-07', ' Test service ', '',
    '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 1200000},
      {"fund_id": "eeeeeeee-0000-4000-8000-000000000102", "amount": 300000}]');
select results_eq(
    $$select service_name, note, status, created_by from public.offering_counts where id = pg_temp.id('c')$$,
    $$values ('Test service'::text, null::text, 'pending'::text, 'aaaaaaaa-0000-4000-8000-000000000008'::uuid)$$,
    'a new count, pending, under the counter');
select is((select sum(amount)::bigint from public.offering_count_lines where count_id = pg_temp.id('c')),
    1500000::bigint, 'with both lines');

select throws_ok(
    $$select public.save_offering_count(null, '2025-09-07', 'Test', '', '[]')$$,
    '22023', null, 'a count needs an amount');
select throws_ok(
    $$select public.save_offering_count(null, '2025-09-07', 'Test', '',
        '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 0}]')$$,
    '23514', null, 'amounts above zero; nothing is left behind');
select is((select count(*)::int from public.offering_counts where service_name = 'Test'), 0,
    'the refused count was not saved without its lines');

-- Correcting: move the missions line to the building fund, change an amount, add none.
select lives_ok(format($$select public.save_offering_count('%s', '2025-09-07', 'Test service', 'Recounted',
    '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 1250000, "from_fund_id": "eeeeeeee-0000-4000-8000-000000000101"},
      {"fund_id": "eeeeeeee-0000-4000-8000-000000000103", "amount": 300000, "from_fund_id": "eeeeeeee-0000-4000-8000-000000000102"}]', %s)$$,
    pg_temp.id('c'), pg_temp.v('c')), 'the counter corrects their count');
select results_eq(
    $$select fund_id, amount from public.offering_count_lines where count_id = pg_temp.id('c') order by amount$$,
    $$values ('eeeeeeee-0000-4000-8000-000000000103'::uuid, 300000::bigint),
             ('eeeeeeee-0000-4000-8000-000000000101'::uuid, 1250000::bigint)$$,
    'lines moved and changed');
select throws_ok(format($$select public.save_offering_count('%s', '2025-09-07', 'Test service', '',
    '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 1, "from_fund_id": "eeeeeeee-0000-4000-8000-000000000101"}]', %s)$$,
    pg_temp.id('c'), pg_temp.v('c')), '22023', null, 'a saved line is never removed');
select throws_ok(format($$select public.save_offering_count('%s', '2025-09-07', 'Test service', '',
    '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 1, "from_fund_id": "eeeeeeee-0000-4000-8000-000000000101"}]', %s)$$,
    pg_temp.id('c'), pg_temp.v('c') - 1), '40001', null, 'a stale version is refused');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
select throws_ok(format($$select public.save_offering_count('%s', '2025-09-07', 'Mine now', '',
    '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 1, "from_fund_id": "eeeeeeee-0000-4000-8000-000000000101"},
      {"fund_id": "eeeeeeee-0000-4000-8000-000000000103", "amount": 1, "from_fund_id": "eeeeeeee-0000-4000-8000-000000000103"}]', %s)$$,
    pg_temp.id('c'), pg_temp.v('c')), '42501', null, 'another counter cannot correct it');
select is((select service_name from public.offering_counts where id = pg_temp.id('c')), 'Test service',
    'and nothing changed');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok($$select public.save_offering_count(null, '2025-09-07', 'Test', '',
    '[{"fund_id": "eeeeeeee-0000-4000-8000-000000000101", "amount": 1}]')$$,
    '42501', null, 'the Secretary enters no count');

-- Names of the people on a count (finance_actor_names()) ------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
select is(
    (select full_name from public.finance_actor_names(array['aaaaaaaa-0000-4000-8000-000000000008'::uuid])),
    'Fake Offering Counter', 'a counter reads the name of the person who made a count');
select is(
    (select count(*)::int from public.finance_actor_names(array['aaaaaaaa-0000-4000-8000-000000000012'::uuid])),
    0, 'but not of an account with nothing in finance');
reset role;
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000011');
select throws_ok($$select * from public.finance_actor_names(array[]::uuid[])$$, '42501', null,
    'a disabled account reads no name');

select * from finish();
rollback;
