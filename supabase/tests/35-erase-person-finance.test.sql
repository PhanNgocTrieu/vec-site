-- 006-finance T005 (spec US5; plan D13): erasing a person keeps their gifts, anonymous, even
-- in a closed month, and leaves no donor id in the finance audit rows. The audit log stays
-- closed to API users who set the erasing flag themselves.
-- Target: Ngô Quốc Bảo (…13, fake). Treasurer …05, sysadmin …09 (members.erase).
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;

-- Two gifts, one of them in a month that is then closed; the second is edited once.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
with f as (insert into public.funds (name_en) values ('Test erase fund') returning id)
insert into ids select 'fund', id from f;
with a as (insert into public.money_accounts (kind, name) values ('cash', 'Test erase cash') returning id)
insert into ids select 'cash', id from a;
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, donor_person_id)
           values ('2023-01-08', 'income', pg_temp.id('fund'), pg_temp.id('cash'), 700000,
                   'bbbbbbbb-0000-4000-8000-000000000013') returning id)
insert into ids select 'closed_gift', id from t;
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, donor_person_id)
           values ('2023-02-05', 'income', pg_temp.id('fund'), pg_temp.id('cash'), 300000,
                   'bbbbbbbb-0000-4000-8000-000000000013') returning id)
insert into ids select 'open_gift', id from t;
update public.finance_transactions set amount = 350000 where id = pg_temp.id('open_gift');
select public.close_period('2023-01-01');
reset role;

select ok(
    (select count(*) from audit.log where table_name = 'public.finance_transactions'
     and 'bbbbbbbb-0000-4000-8000-000000000013' in (old_data ->> 'donor_person_id',
                                                  new_data ->> 'donor_person_id')) = 3,
    'setup: three finance audit rows name the donor');

-- S3 still holds: the flag from the API opens nothing, for UPDATE either ---------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select set_config('audit.erasing', 'on', true);
select throws_ok(
    $$update audit.log set new_data = '{}' where table_name = 'public.finance_transactions'$$,
    '42501', null, 'an API user with the flag on still cannot change audit rows');
select set_config('audit.erasing', 'off', true);

select lives_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000013', 'Ngô Quốc Bảo')$$,
    'the System admin erases the person, with a gift in a closed month');
reset role;

select results_eq(
    $$select id, amount, donor_person_id from public.finance_transactions
      where id in (pg_temp.id('closed_gift'), pg_temp.id('open_gift')) order by occurred_on$$,
    $$values (pg_temp.id('closed_gift'), 700000::bigint, null::uuid),
             (pg_temp.id('open_gift'), 350000::bigint, null::uuid)$$,
    'the gifts stay with every amount, anonymous');
select is(public.finance_month_closed('2023-01-15'), true, 'the closed month stays closed');
select is(
    (select count(*)::int from audit.log where table_name = 'public.finance_transactions'
     and (old_data ? 'donor_person_id' and old_data ->> 'donor_person_id' = 'bbbbbbbb-0000-4000-8000-000000000013'
          or new_data ->> 'donor_person_id' = 'bbbbbbbb-0000-4000-8000-000000000013')),
    0, 'no finance audit row names the person any more');
select ok(
    exists (select 1 from audit.log where table_name = 'public.finance_transactions'
            and record_id = pg_temp.id('open_gift')::text and action = 'update'
            and old_data ->> 'amount' = '300000' and new_data ->> 'amount' = '350000'),
    'the amounts in the audit rows stay');
select is(
    (select count(*)::int from audit.log where table_name = 'public.finance_transactions'
     and record_id in (pg_temp.id('closed_gift')::text, pg_temp.id('open_gift')::text)),
    5, 'and so do the rows: two inserts, the edit, the two anonymised gifts');
select is(
    (select count(*)::int from audit.log where action = 'erase'
     and record_id = 'bbbbbbbb-0000-4000-8000-000000000013'),
    1, 'one erase row, as before');

select * from finish();
rollback;
