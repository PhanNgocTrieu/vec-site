-- 006-finance T004 (spec US7; plan D14, D15): expense requests. Any admin user asks;
-- Core Team, Core Team Leader or Head Unit approve, never their own; the Treasurer pays.
-- Fake accounts (fake-data/seed/01-users.sql): pastoral …01 (Head Unit), deacon …02 (Core
-- Team), leader …03, staff …04 (Personnel), treasurer …05, secretary …06, counter …08,
-- coreleader …13.
begin;
select plan(39);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;
-- Versions read as the database owner: a requester may not see the row after a change.
create function pg_temp.v(n text) returns int language sql security definer as $$
    select version from public.expense_requests where id = pg_temp.id(n)
$$;
grant execute on function pg_temp.v(text) to authenticated;

-- Work already waiting in the fake seed, per person.
create temporary table base (name text primary key, n int) on commit drop;
grant select, insert on base to authenticated;

-- Configuration (Treasurer) -------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
insert into base values ('deacon', public.pending_finance_work_count());
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
insert into base values ('treasurer', public.pending_finance_work_count());
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
with f as (insert into public.funds (name_en) values ('Test request fund') returning id)
insert into ids select 'fund', id from f;
with a as (insert into public.money_accounts (kind, name, bank_name, account_last4)
           values ('bank', 'Test request bank', 'Fake Bank', '4321') returning id)
insert into ids select 'bank', id from a;
with c as (insert into public.finance_categories (direction, name_en) values ('expense', 'Test equipment') returning id)
insert into ids select 'equipment', id from c;

-- Sending -----------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
insert into ids select 'guitar', public.submit_expense_request('Test guitar strings', 450000);
select results_eq(
    $$select status, requested_by, amount_estimate, version from public.expense_requests
      where id = pg_temp.id('guitar')$$,
    $$values ('pending'::text, 'aaaaaaaa-0000-4000-8000-000000000003'::uuid, 450000::bigint, 1)$$,
    'a leader sends a request: pending, theirs');
select throws_ok($$select public.submit_expense_request('  ', 1000)$$, '22023', null,
    'a request says what the money is for');
select throws_ok($$select public.submit_expense_request('Test', 0)$$, '23514', null,
    'the amount is above zero');
select throws_ok(
    $$insert into public.expense_requests (purpose, amount_estimate) values ('x', 1)$$,
    '42501', null, 'no direct insert');
select throws_ok(
    format($$select public.review_expense_request('%s', true, null, 1)$$, pg_temp.id('guitar')),
    '42501', null, 'a leader cannot review');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
insert into ids select 'mic', public.submit_expense_request('Test microphone', 2000000);
select is((select count(*)::int from public.expense_requests), 1,
    'Personnel see only their own request');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is((select count(*)::int from public.expense_requests), 0,
    'the Secretary sees nobody else''s requests');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
select is((select count(*)::int from public.expense_requests), 0, 'nor does the counter');

-- Core Team sends one too: someone else must approve it
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
insert into ids select 'chairs', public.submit_expense_request('Test chairs', 6000000);
select is((select count(*)::int from public.expense_requests where id in
    (pg_temp.id('guitar'), pg_temp.id('mic'), pg_temp.id('chairs'))), 3,
    'Core Team (reviewer) sees every request');
select throws_ok(
    format($$select public.review_expense_request('%s', true, null, %s)$$, pg_temp.id('chairs'), pg_temp.v('chairs')),
    '42501', null, 'nobody approves their own request');
select is(public.pending_finance_work_count() - (select n from base where name = 'deacon'), 2,
    'Core Team has two more requests to review (not their own)');

-- Reviewing ---------------------------------------------------------------------------------
select throws_ok(
    format($$select public.review_expense_request('%s', false, ' ', %s)$$, pg_temp.id('mic'), pg_temp.v('mic')),
    '22023', null, 'a refusal needs a reason');
select throws_ok(
    format($$select public.review_expense_request('%s', true, null, %s)$$, pg_temp.id('guitar'), pg_temp.v('guitar') - 1),
    '40001', null, 'a review of a request that changed since is refused');
select lives_ok(
    format($$select public.review_expense_request('%s', true, null, %s)$$, pg_temp.id('guitar'), pg_temp.v('guitar')),
    'Core Team approves the leader''s request');
select lives_ok(
    format($$select public.review_expense_request('%s', false, 'Borrow one first', %s)$$, pg_temp.id('mic'), pg_temp.v('mic')),
    'Core Team refuses another with a reason');
select throws_ok(
    format($$select public.review_expense_request('%s', false, 'late', %s)$$, pg_temp.id('guitar'), pg_temp.v('guitar')),
    '55000', null, 'a request is reviewed once');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select lives_ok(
    format($$select public.review_expense_request('%s', true, null, %s)$$, pg_temp.id('chairs'), pg_temp.v('chairs')),
    'the Core Team Leader approves the Core Team request (same rights as Head Unit)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select results_eq(
    $$select status, reject_reason from public.expense_requests where id = pg_temp.id('mic')$$,
    $$values ('rejected'::text, 'Borrow one first'::text)$$,
    'the requester sees the reason');
select throws_ok(
    format($$select public.cancel_expense_request('%s', %s)$$, pg_temp.id('mic'), pg_temp.v('mic')),
    '55000', null, 'a reviewed request cannot be cancelled');

-- Cancelling -------------------------------------------------------------------------------
insert into ids select 'cable', public.submit_expense_request('Test cables', 100000);
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    format($$select public.cancel_expense_request('%s', %s)$$, pg_temp.id('cable'), pg_temp.v('cable')),
    'P0002', null, 'only the requester cancels');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select lives_ok(
    format($$select public.cancel_expense_request('%s', %s)$$, pg_temp.id('cable'), pg_temp.v('cable')),
    'the requester cancels a pending request');

-- Paying -----------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    format($$select public.pay_expense_request('%s', '%s', '%s', 430000, '2025-06-10', null, %s)$$,
           pg_temp.id('guitar'), pg_temp.id('fund'), pg_temp.id('bank'), pg_temp.v('guitar')),
    '42501', null, 'reviewers do not pay');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is(public.pending_finance_work_count() - (select n from base where name = 'treasurer'), 2,
    'the Treasurer has two more approved requests to pay');
select throws_ok(
    format($$select public.review_expense_request('%s', true, null, 1)$$, pg_temp.id('cable')),
    '42501', null, 'the Treasurer does not review');
select throws_ok(
    format($$select public.pay_expense_request('%s', '%s', '%s', 1, '2025-06-10', null, %s)$$,
           pg_temp.id('mic'), pg_temp.id('fund'), pg_temp.id('bank'), pg_temp.v('mic')),
    '55000', null, 'a refused request is not paid');
insert into ids select 'guitar_tx', public.pay_expense_request(
    pg_temp.id('guitar'), pg_temp.id('fund'), pg_temp.id('bank'), 430000, '2025-06-10', null,
    pg_temp.v('guitar'), pg_temp.id('equipment'));
select results_eq(
    $$select kind, amount, description, category_id, occurred_on from public.finance_transactions
      where id = pg_temp.id('guitar_tx')$$,
    $$values ('expense'::text, 430000::bigint, 'Test guitar strings'::text, pg_temp.id('equipment'), '2025-06-10'::date)$$,
    'paying records the real amount as an expense');
select throws_ok(
    format($$select public.pay_expense_request('%s', '%s', '%s', 1, '2025-06-10', null, %s)$$,
           pg_temp.id('guitar'), pg_temp.id('fund'), pg_temp.id('bank'), pg_temp.v('guitar')),
    '55000', null, 'a request is paid once');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select results_eq(
    $$select status, transaction_id from public.expense_requests where id = pg_temp.id('guitar')$$,
    $$values ('paid'::text, pg_temp.id('guitar_tx'))$$,
    'the requester sees it paid, linked to the expense');
select is((select count(*)::int from public.finance_transactions), 0,
    'the requester still sees no ledger row');

-- Voiding the expense returns the request ---------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select lives_ok(
    format($$select public.void_transaction('%s', 'Wrong fund', %s)$$, pg_temp.id('guitar_tx'),
           (select version from public.finance_transactions where id = pg_temp.id('guitar_tx'))),
    'the Treasurer voids the expense');
select results_eq(
    $$select status, transaction_id is null, paid_at is null from public.expense_requests
      where id = pg_temp.id('guitar')$$,
    $$values ('approved'::text, true, true)$$,
    'the request is approved again, waiting to be paid');

-- Files ----------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
insert into ids select 'quote', public.submit_expense_request('Test keyboard', 3000000);
insert into ids values ('file', gen_random_uuid());
select lives_ok(
    format($$insert into storage.objects (bucket_id, name, owner_id)
             values ('finance-files', 'expense-requests/%s/%s.pdf', auth.uid())$$,
           pg_temp.id('quote'), pg_temp.id('file')),
    'the requester uploads a quote to their pending request');
select throws_ok(
    format($$insert into storage.objects (bucket_id, name, owner_id)
             values ('finance-files', 'expense-requests/%s/%s.pdf', auth.uid())$$,
           pg_temp.id('guitar'), gen_random_uuid()),
    '42501', null, 'not to a request that is no longer pending');
select lives_ok(
    format($$select public.attach_expense_request_file('%s', 'expense-requests/%s/%s.pdf', %s)$$,
           pg_temp.id('quote'), pg_temp.id('quote'), pg_temp.id('file'), pg_temp.v('quote')),
    'and links it');
select throws_ok(
    format($$select public.attach_expense_request_file('%s', 'expense-requests/%s/%s.pdf', %s)$$,
           pg_temp.id('quote'), pg_temp.id('guitar'), pg_temp.id('file'), pg_temp.v('quote')),
    '22023', null, 'a file in another request''s folder is refused');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from storage.objects where bucket_id = 'finance-files'
           and name like 'expense-requests/%'), 0, 'another user sees no quote');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from storage.objects where bucket_id = 'finance-files'
           and name like 'expense-requests/' || pg_temp.id('quote') || '/%'), 1,
    'Head Unit (reviewer) sees the quote');
reset role;

-- Nothing deleted, everything logged ---------------------------------------------------------
select throws_ok(
    $$delete from public.expense_requests where id = pg_temp.id('mic')$$,
    '55000', null, 'requests are never deleted');
select ok(
    exists (select 1 from audit.log where table_name = 'public.expense_requests'
            and record_id = pg_temp.id('guitar')::text and new_data ->> 'status' = 'paid')
    and exists (select 1 from audit.table_permissions
                where table_name = 'public.expense_requests' and permission_code = 'finance.view'),
    'every step is in the audit log, shown to finance.view');

select * from finish();
rollback;
