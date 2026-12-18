-- Funds and the ledger: Staff read and send expense requests; Head Unit / Core Team record,
-- void, review. Money is never deleted. Accounts: deacon …02, leader …03, staff …04.
-- Fake ids (fake-data/seed/10-finance.sql): general fund …101, cash …201, income category …302.
begin;
select plan(14);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.gift() returns uuid language sql as $$
    select id from public.finance_transactions where description = 'Fake test gift';
$$;

set local role authenticated;

-- Staff ----------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select ok((select count(*) from public.finance_transactions) > 0, 'Staff reads the ledger');
select ok((select count(*) from public.finance_summary(2026)) > 0, 'Staff reads fund totals');
select ok((public.finance_report('2026-11-01', '2026-12-31') -> 'funds') is not null,
    'Staff reads finance reports');
select throws_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount)
      values (current_date, 'income', 'eeeeeeee-0000-4000-8000-000000000101',
              'eeeeeeee-0000-4000-8000-000000000201', 100000)$$,
    '42501', null, 'Staff does not record income');
select throws_ok(
    $$insert into public.funds (name_en, name_vi) values ('Fake fund', 'Quỹ giả')$$,
    '42501', null, 'Staff does not add funds');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select lives_ok(
    $$select public.submit_expense_request('Fake guitar strings', 300000, 'dddddddd-0000-4000-8000-000000000001')$$,
    'Staff sends an expense request');
select throws_ok(
    $$select public.review_expense_request(r.id, true, null, r.version)
        from public.expense_requests r where r.purpose = 'Fake guitar strings'$$,
    '42501', null, 'Staff does not review expense requests');

-- Core Team ------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount,
          category_id, donor_person_id, description)
      values (current_date, 'income',
              'eeeeeeee-0000-4000-8000-000000000101', 'eeeeeeee-0000-4000-8000-000000000201',
              250000, 'eeeeeeee-0000-4000-8000-000000000302', 'bbbbbbbb-0000-4000-8000-000000000007',
              'Fake test gift')$$,
    'Core Team records a gift with its donor');
select ok(
    exists (select 1 from public.finance_donor_names(array['bbbbbbbb-0000-4000-8000-000000000007'::uuid])),
    'the donor''s name is shown on the ledger');
select lives_ok(
    $$select public.review_expense_request(r.id, true, null, r.version)
        from public.expense_requests r where r.purpose = 'Fake guitar strings'$$,
    'Core Team approves an expense request');
select throws_ok(
    $$delete from public.finance_transactions where id = pg_temp.gift()$$,
    '42501', null, 'nobody deletes a transaction through the API');
select lives_ok(
    $$select public.void_transaction(t.id, 'Fake mistake', t.version)
        from public.finance_transactions t where t.id = pg_temp.gift()$$,
    'Core Team voids it with a reason');
select is(
    (select void_reason from public.finance_transactions where id = pg_temp.gift()),
    'Fake mistake', 'the voided row stays, with its reason');

reset role;
select throws_ok(
    $$delete from public.finance_transactions where description = 'Fake test gift'$$,
    '55000', null, 'not even the server deletes money');

select * from finish();
rollback;
