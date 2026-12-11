-- 006-finance T001 (spec US1, US4, US8; plan D1–D7, D9–D11, D19, D20): permissions,
-- configuration lists, the ledger, transfers, voids, closed months.
-- Fake accounts (fake-data/seed/01-users.sql): pastoral …01, deacon …02 (Core Team),
-- leader …03, staff …04 (no responsibility), treasurer …05, secretary …06, counter …08,
-- sysadmin …09. Dates are in 2025 so the fake finance data (later months) stays apart.
begin;
select plan(57);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;

-- Start from a ledger without the fake seed's choices (fake-data/seed/10-finance.sql): no
-- offering fund yet, no closed month. Rolled back at the end.
update public.funds set receives_offerings = false;
update public.accounting_periods set closed_at = null, closed_by = null;

-- Permissions ------------------------------------------------------------------------------
select results_eq(
    $$select code from public.permissions where code like 'finance.%' or code like 'offering_counts.%'
        or code like 'expense_requests.%' order by code$$,
    $$values ('expense_requests.create'), ('expense_requests.review'), ('finance.comment'),
             ('finance.manage_categories'), ('finance.manage_funds'), ('finance.record'),
             ('finance.reopen'), ('finance.summary'), ('finance.view'), ('offering_counts.enter')$$,
    'the ten finance permissions exist');
select results_eq(
    $$select permission_code from public.position_permissions
      where position_code = 'staff' and permission_code not like 'newcomers.%' order by 1$$,
    $$values ('admin.access'), ('expense_requests.create'), ('finance.summary')$$,
    'Personnel get exactly admin access, the finance summary and expense requests');
select results_eq(
    $$select r.code from public.responsibilities r
      where not exists (select 1 from public.responsibility_permissions rp
                        where rp.responsibility_code = r.code and rp.permission_code = 'finance.summary')
      order by 1$$,
    $$select null::text where false$$,
    'every responsibility sees the finance summary');
select is(
    (select count(*)::int from public.position_permissions
     where permission_code = 'finance.view'),
    3, 'full view by position: Head Unit, Core Team Leader, Core Team');
select is(
    (select array_agg(responsibility_code order by 1) from public.responsibility_permissions
     where permission_code = 'finance.record'),
    array['treasurer'], 'only the Treasurer records');

-- anon -----------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.funds', '42501', null, 'anon cannot read funds');
select throws_ok('select * from public.finance_transactions', '42501', null, 'anon cannot read the ledger');
reset role;

-- Treasurer: configuration ---------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');

with f as (insert into public.funds (name_en, name_vi, receives_offerings)
           values ('Test General', 'Quỹ thử chung', true) returning id)
insert into ids select 'general', id from f;
with f as (insert into public.funds (name_en) values ('Test Missions') returning id)
insert into ids select 'missions', id from f;
with a as (insert into public.money_accounts (kind, name) values ('cash', 'Test safe') returning id)
insert into ids select 'cash', id from a;
with a as (insert into public.money_accounts (kind, name, bank_name, account_last4)
           values ('bank', 'Test bank', 'Fake Bank', '1234') returning id)
insert into ids select 'bank', id from a;
with c as (insert into public.finance_categories (direction, name_en) values ('income', 'Test gifts') returning id)
insert into ids select 'gifts', id from c;
with c as (insert into public.finance_categories (direction, name_en) values ('expense', 'Test power') returning id)
insert into ids select 'power', id from c;
select is((select count(*)::int from ids), 6, 'the Treasurer adds funds, money accounts and categories');

select throws_ok(
    $$insert into public.money_accounts (kind, name, bank_name) values ('bank', 'X', 'Fake Bank')$$,
    '23514', null, 'a bank account needs its last four digits');
select throws_ok(
    $$insert into public.money_accounts (kind, name, bank_name, account_last4) values ('bank', 'X', 'Fake Bank', '12345')$$,
    '23514', null, 'only four digits are stored');
select throws_ok(
    $$insert into public.funds (name_en, receives_offerings) values ('Second', true)$$,
    '23505', null, 'only one fund receives offerings');
select throws_ok(
    $$insert into public.funds (name_en) values ('  ')$$,
    '23514', null, 'a fund needs a name');

-- Treasurer: the ledger --------------------------------------------------------------------
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, category_id, donor_person_id)
           values ('2025-01-05', 'income', pg_temp.id('general'), pg_temp.id('bank'), 1500000, pg_temp.id('gifts'),
                   'bbbbbbbb-0000-4000-8000-000000000004') returning id)
insert into ids select 'income', id from t;
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, category_id)
           values ('2025-01-10', 'expense', pg_temp.id('general'), pg_temp.id('cash'), 200000, pg_temp.id('power')) returning id)
insert into ids select 'expense', id from t;
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
           values ('2025-01-01', 'opening', pg_temp.id('missions'), pg_temp.id('bank'), 3000000) returning id)
insert into ids select 'opening', id from t;
select ok(
    (select version = 1 and created_by = 'aaaaaaaa-0000-4000-8000-000000000005'
     from public.finance_transactions where id = pg_temp.id('income')),
    'a new row has version 1 and its author');

select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
      values ('2025-01-05', 'income', pg_temp.id('general'), pg_temp.id('cash'), 0)$$,
    '23514', null, 'an amount must be more than zero');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, donor_person_id)
      values ('2025-01-05', 'expense', pg_temp.id('general'), pg_temp.id('cash'), 1, 'bbbbbbbb-0000-4000-8000-000000000004')$$,
    '23514', null, 'only income has a donor');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, category_id)
      values ('2025-01-05', 'income', pg_temp.id('general'), pg_temp.id('cash'), 1, pg_temp.id('power'))$$,
    '22023', null, 'an expense category cannot go on income');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, transfer_id)
      values ('2025-01-05', 'transfer_in', pg_temp.id('general'), pg_temp.id('cash'), 1, gen_random_uuid())$$,
    '42501', null, 'transfers cannot be written directly');

update public.finance_transactions set amount = 250000 where id = pg_temp.id('expense');
select is(
    (select version from public.finance_transactions where id = pg_temp.id('expense')),
    2, 'an edit raises the version');
select throws_ok(
    $$update public.finance_transactions set kind = 'income' where id = pg_temp.id('expense')$$,
    '42501', null, 'the kind cannot be changed');
select throws_ok(
    $$update public.finance_transactions set voided_at = now(), void_reason = 'x' where id = pg_temp.id('expense')$$,
    '42501', null, 'voiding goes through void_transaction()');
select throws_ok(
    $$delete from public.finance_transactions where id = pg_temp.id('expense')$$,
    '42501', null, 'the Treasurer cannot delete');

-- Transfers and voids
insert into ids values ('transfer', public.record_transfer(
    pg_temp.id('general'), pg_temp.id('cash'), pg_temp.id('general'), pg_temp.id('bank'),
    100000, '2025-01-12', 'Cash to the bank'));
select results_eq(
    $$select kind, amount from public.finance_transactions where transfer_id = pg_temp.id('transfer') order by kind$$,
    $$values ('transfer_in'::text, 100000::bigint), ('transfer_out', 100000)$$,
    'a transfer is a matching pair');
select throws_ok(
    $$select public.record_transfer(pg_temp.id('general'), pg_temp.id('cash'), pg_temp.id('general'), pg_temp.id('cash'), 1, '2025-01-12')$$,
    '22023', null, 'a transfer must change fund or account');
select throws_ok(
    $$update public.finance_transactions set amount = 1 where transfer_id = pg_temp.id('transfer') and kind = 'transfer_in'$$,
    '55000', null, 'half of a transfer cannot be edited');

select throws_ok(
    $$select public.void_transaction(pg_temp.id('expense'), 'typo', 1)$$,
    '40001', null, 'voiding an outdated version is refused');
select throws_ok(
    $$select public.void_transaction(pg_temp.id('expense'), '  ', 2)$$,
    '22023', null, 'voiding needs a reason');
select lives_ok(
    $$select public.void_transaction((select id from public.finance_transactions where transfer_id = pg_temp.id('transfer') and kind = 'transfer_in'), 'Wrong day', 1)$$,
    'the Treasurer voids half of a transfer');
select is(
    (select count(*)::int from public.finance_transactions
     where transfer_id = pg_temp.id('transfer') and voided_at is not null and void_reason = 'Wrong day'),
    2, 'both halves are voided');
select throws_ok(
    $$select public.void_transaction((select id from public.finance_transactions where transfer_id = pg_temp.id('transfer') and kind = 'transfer_out'), 'again', 2)$$,
    '55000', null, 'a voided row cannot be voided again');
select throws_ok(
    $$update public.finance_transactions set description = 'x' where transfer_id = pg_temp.id('transfer') and kind = 'transfer_out'$$,
    '55000', null, 'a voided row cannot change');

-- Archived references
update public.funds set archived_at = now() where id = pg_temp.id('missions');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
      values ('2025-01-05', 'income', pg_temp.id('missions'), pg_temp.id('cash'), 1)$$,
    '22023', null, 'an archived fund takes no new rows');
update public.funds set archived_at = null where id = pg_temp.id('missions');
select throws_ok(
    $$delete from public.funds where id = pg_temp.id('missions')$$,
    '42501', null, 'funds are not deleted');

-- Closing months ---------------------------------------------------------------------------
insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
values ('2025-02-03', 'income', pg_temp.id('general'), pg_temp.id('cash'), 50000);
select throws_ok($$select public.close_period('2025-02-01')$$, '55000', 'Close the earlier months first',
    'months close in order');
select throws_ok($$select public.close_period((current_date + interval '1 month')::date)$$, '22023', null,
    'a month that has not started cannot be closed');
select lives_ok($$select public.close_period('2025-01-20')$$, 'the Treasurer closes January');
select throws_ok($$select public.close_period('2025-01-01')$$, '55000', null, 'January is closed once');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
      values ('2025-01-31', 'income', pg_temp.id('general'), pg_temp.id('cash'), 1)$$,
    '55000', null, 'no new row in a closed month');
select throws_ok(
    $$update public.finance_transactions set description = 'late' where id = pg_temp.id('income')$$,
    '55000', null, 'no edit in a closed month');
select throws_ok(
    $$update public.finance_transactions set occurred_on = '2025-01-15' where occurred_on = '2025-02-03'$$,
    '55000', null, 'no moving a row into a closed month');
select throws_ok(
    $$select public.void_transaction(pg_temp.id('income'), 'late', 1)$$,
    '55000', null, 'no void in a closed month');
select lives_ok($$select public.close_period('2025-02-01')$$, 'then February closes');

-- Core Team (deacon@) --------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select ok((select count(*) from public.finance_transactions) >= 5, 'Core Team reads the ledger');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
      values ('2025-03-01', 'income', pg_temp.id('general'), pg_temp.id('cash'), 1)$$,
    '42501', null, 'Core Team does not record');
select throws_ok($$select public.close_period('2025-03-01')$$, '42501', null, 'Core Team does not close');
select throws_ok($$select public.reopen_period('2025-01-01', 'fix')$$, '55000', 'Reopen the later months first',
    'reopening goes from the latest month');
select throws_ok($$select public.reopen_period('2025-02-01', ' ')$$, '22023', null, 'reopening needs a reason');
select lives_ok($$select public.reopen_period('2025-02-01', 'Missing receipt')$$, 'Core Team reopens February');
select is(
    (select reason from public.accounting_period_events where month = '2025-02-01' and action = 'reopen'),
    'Missing receipt', 'the reason is kept');
update public.funds set name_en = 'Test General Fund' where id = pg_temp.id('general');
select is((select name_en from public.funds where id = pg_temp.id('general')), 'Test General Fund',
    'Core Team edits funds');
select throws_ok(
    $$insert into public.finance_categories (direction, name_en) values ('income', 'X')$$,
    '42501', null, 'Core Team does not manage categories');

-- Secretary: summary only ------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is((select count(*)::int from public.finance_transactions), 0, 'the Secretary reads no ledger row');
select is((select count(*)::int from public.funds), 0, 'the Secretary reads no fund');
select throws_ok($$select public.reopen_period('2025-01-01', 'x')$$, '42501', null, 'the Secretary cannot reopen');

-- Offering counter: funds in use only ------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
select ok((select count(*) from public.funds where id = pg_temp.id('general')) = 1
    and (select count(*) from public.money_accounts) = 0,
    'a counter sees funds in use, not money accounts');
select is((select count(*)::int from public.finance_transactions), 0, 'a counter reads no ledger row');

-- Even the database owner cannot delete -----------------------------------------------------
reset role;
select throws_ok(
    $$delete from public.finance_transactions where id = pg_temp.id('income')$$,
    '55000', null, 'deleting is refused for everyone, secret key included');
select ok(
    (select count(*) = 6 from audit.table_permissions where permission_code = 'finance.view'
     and table_name in ('public.finance_settings', 'public.funds', 'public.money_accounts',
                        'public.finance_categories', 'public.accounting_periods',
                        'public.finance_transactions')),
    'finance audit rows are shown to finance.view only');

select * from finish();
rollback;
