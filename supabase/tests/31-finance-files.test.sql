-- 006-finance T002 (plan D15, spike S1): the private finance-files bucket and the receipt
-- path on the ledger. Fake accounts (fake-data/seed/01-users.sql): deacon …02 (Core Team,
-- finance.view), leader …03 (summary only), treasurer …05, counter …08.
begin;
select plan(15);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;

-- The bucket -------------------------------------------------------------------------------
select results_eq(
    $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'finance-files'$$,
    $$values (false, 10485760::bigint, array['application/pdf', 'image/jpeg', 'image/png'])$$,
    'finance-files is private, 10 MB, PDF, JPG or PNG only');

-- A transaction to attach a receipt to (Treasurer) --------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
with f as (insert into public.funds (name_en) values ('Test files fund') returning id)
insert into ids select 'fund', id from f;
with a as (insert into public.money_accounts (kind, name) values ('cash', 'Test files cash') returning id)
insert into ids select 'cash', id from a;
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, description)
           values ('2025-03-03', 'expense', pg_temp.id('fund'), pg_temp.id('cash'), 120000, 'Test receipt')
           returning id)
insert into ids select 'tx', id from t;
insert into ids values ('file', gen_random_uuid());

-- Objects ----------------------------------------------------------------------------------
select lives_ok(
    format($$insert into storage.objects (bucket_id, name, owner_id)
             values ('finance-files', 'transactions/%s/%s.pdf', auth.uid())$$,
           pg_temp.id('tx'), pg_temp.id('file')),
    'the Treasurer adds a receipt in a transaction folder');
select throws_ok(
    $$insert into storage.objects (bucket_id, name, owner_id)
      values ('finance-files', 'elsewhere/receipt.pdf', auth.uid())$$,
    '42501', null, 'not outside the transactions folder');
update storage.objects set name = 'transactions/renamed.pdf' where bucket_id = 'finance-files';
select is(
    (select count(*)::int from storage.objects where bucket_id = 'finance-files'
     and name = 'transactions/renamed.pdf'),
    0, 'nobody renames or replaces a finance file');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'finance-files'
     and name like 'transactions/' || pg_temp.id('tx') || '/%'),
    1, 'Core Team (finance.view) sees the receipt');
select throws_ok(
    format($$insert into storage.objects (bucket_id, name, owner_id)
             values ('finance-files', 'transactions/%s/%s.png', auth.uid())$$,
           pg_temp.id('tx'), gen_random_uuid()),
    '42501', null, 'Core Team does not add receipts (no finance.record)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'finance-files'),
    0, 'a leader (summary only) sees no finance file');
select throws_ok(
    format($$insert into storage.objects (bucket_id, name, owner_id)
             values ('finance-files', 'transactions/%s/%s.pdf', auth.uid())$$,
           pg_temp.id('tx'), gen_random_uuid()),
    '42501', null, 'a leader adds no finance file');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'finance-files'),
    0, 'the offering counter sees no finance file');
reset role;

set local role anon;
select is(
    (select count(*)::int from storage.objects where bucket_id = 'finance-files'),
    0, 'anon sees no finance file');
reset role;

-- The receipt path on the ledger -------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select lives_ok(
    format($$update public.finance_transactions set attachment_path = 'transactions/%s/%s.pdf'
             where id = '%s'$$, pg_temp.id('tx'), pg_temp.id('file'), pg_temp.id('tx')),
    'the Treasurer links the receipt to its transaction');
select throws_ok(
    format($$update public.finance_transactions set attachment_path = 'transactions/%s/%s.pdf'
             where id = '%s'$$, gen_random_uuid(), gen_random_uuid(), pg_temp.id('tx')),
    '23514', null, 'the receipt must sit in the folder of its own transaction');
select throws_ok(
    format($$update public.finance_transactions set attachment_path = 'transactions/%s/receipt.exe'
             where id = '%s'$$, pg_temp.id('tx'), pg_temp.id('tx')),
    '23514', null, 'only uuid.pdf, .jpg or .png names');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
update public.finance_transactions set attachment_path = null where id = pg_temp.id('tx');
reset role;

select is(
    (select attachment_path from public.finance_transactions where id = pg_temp.id('tx')),
    format('transactions/%s/%s.pdf', pg_temp.id('tx'), pg_temp.id('file')),
    'Core Team cannot change the receipt (no finance.record): it stays linked');
select ok(
    exists (select 1 from audit.log where table_name = 'public.finance_transactions'
            and record_id = pg_temp.id('tx')::text and action = 'update'
            and new_data ->> 'attachment_path' is not null),
    'linking a receipt is in the audit log');

select * from finish();
rollback;
