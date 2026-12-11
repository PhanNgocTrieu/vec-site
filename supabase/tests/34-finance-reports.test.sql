-- 006-finance T005 (spec US9, US10; plan D6, D12, D16, D18): the detailed report matches the
-- ledger, the summary level reads totals only, donor names, comments by the org chart.
-- Fake accounts (fake-data/seed/01-users.sql): pastoral …01 (Head Unit), deacon …02 (Core
-- Team; Translation Team reports to them), leader …03, staff …04, treasurer …05,
-- secretary …06, media …07. Dates are in 2024 so nothing else is in the period.
begin;
select plan(33);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;
create temporary table r (name text primary key, data jsonb) on commit drop;
grant select, insert on r to authenticated;
create function pg_temp.fund(report text, fund text) returns jsonb language sql as $$
    select f from r, jsonb_array_elements(r.data -> 'funds') f
    where r.name = report and (f ->> 'fund_id')::uuid = pg_temp.id(fund)
$$;
grant execute on function pg_temp.fund(text, text) to authenticated;

-- A ledger over three months (Treasurer) ---------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
with f as (insert into public.funds (name_en) values ('Test report general') returning id)
insert into ids select 'general', id from f;
with f as (insert into public.funds (name_en) values ('Test report building') returning id)
insert into ids select 'building', id from f;
with a as (insert into public.money_accounts (kind, name) values ('cash', 'Test report cash') returning id)
insert into ids select 'cash', id from a;
with c as (insert into public.finance_categories (direction, name_en) values ('income', 'Test offerings') returning id)
insert into ids select 'offerings', id from c;
with c as (insert into public.finance_categories (direction, name_en) values ('expense', 'Test rent') returning id)
insert into ids select 'rent', id from c;

insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, description, category_id)
values ('2024-01-01', 'opening', pg_temp.id('general'), pg_temp.id('cash'), 10000000, 'Opening', null),
       ('2024-01-07', 'income', pg_temp.id('general'), pg_temp.id('cash'), 3000000, 'Jan offering', pg_temp.id('offerings')),
       ('2024-01-20', 'expense', pg_temp.id('general'), pg_temp.id('cash'), 1000000, 'Jan rent', pg_temp.id('rent')),
       ('2024-02-04', 'income', pg_temp.id('general'), pg_temp.id('cash'), 2500000, 'Feb offering', pg_temp.id('offerings')),
       ('2024-02-20', 'expense', pg_temp.id('general'), pg_temp.id('cash'), 1000000, 'Feb rent', pg_temp.id('rent')),
       ('2024-02-21', 'expense', pg_temp.id('general'), pg_temp.id('cash'), 400000, 'Feb no category', null),
       ('2024-03-03', 'income', pg_temp.id('general'), pg_temp.id('cash'), 2000000, 'Mar offering', pg_temp.id('offerings'));
with t as (insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, description)
           values ('2024-02-10', 'income', pg_temp.id('general'), pg_temp.id('cash'), 999999, 'Typo') returning id)
insert into ids select 'typo', id from t;
select public.void_transaction(pg_temp.id('typo'), 'Typed twice',
    (select version from public.finance_transactions where id = pg_temp.id('typo')));
select public.record_transfer(pg_temp.id('general'), pg_temp.id('cash'), pg_temp.id('building'),
    pg_temp.id('cash'), 1500000, '2024-02-15', 'Save for the building');

-- The detailed report ------------------------------------------------------------------------
insert into r values ('feb', public.finance_report('2024-02-01', '2024-02-29'));
select results_eq(
    $$select (f ->> 'opening_balance')::bigint, (f ->> 'income')::bigint, (f ->> 'expense')::bigint,
             (f ->> 'transfer_out')::bigint, (f ->> 'closing_balance')::bigint
      from pg_temp.fund('feb', 'general') f$$,
    $$values (12000000::bigint, 2500000::bigint, 1400000::bigint, 1500000::bigint, 11600000::bigint)$$,
    'February, general fund: opening, income, expense, transfer out, closing');
select results_eq(
    $$select (f ->> 'opening_balance')::bigint, (f ->> 'transfer_in')::bigint, (f ->> 'closing_balance')::bigint
      from pg_temp.fund('feb', 'building') f$$,
    $$values (0::bigint, 1500000::bigint, 1500000::bigint)$$,
    'February, building fund: the transfer in');
select is(
    (select sum((f ->> 'closing_balance')::bigint) from r, jsonb_array_elements(r.data -> 'funds') f
     where r.name = 'feb' and (f ->> 'fund_id')::uuid in (pg_temp.id('general'), pg_temp.id('building'))),
    (select sum(public.finance_signed_amount(kind, amount)) from public.finance_transactions
     where voided_at is null and occurred_on < '2024-03-01'
       and fund_id in (pg_temp.id('general'), pg_temp.id('building'))),
    'closing balances equal the sum of the ledger rows');
select is(
    (select (f ->> 'opening_balance')::bigint + (f ->> 'opening_entries')::bigint + (f ->> 'income')::bigint
          + (f ->> 'transfer_in')::bigint - (f ->> 'expense')::bigint - (f ->> 'transfer_out')::bigint
     from pg_temp.fund('feb', 'general') f),
    (select (f ->> 'closing_balance')::bigint from pg_temp.fund('feb', 'general') f),
    'opening + movements = closing');
select results_eq(
    $$select c ->> 'direction', (c ->> 'total')::bigint, c ->> 'category_id'
      from r, jsonb_array_elements(r.data -> 'categories') c where r.name = 'feb'
      order by c ->> 'direction', (c ->> 'total')::bigint$$,
    $$values ('expense', 400000::bigint, null::text), ('expense', 1000000::bigint, pg_temp.id('rent')::text),
             ('income', 2500000::bigint, pg_temp.id('offerings')::text)$$,
    'by category, transfers and voided rows left out, no category kept apart');
select results_eq(
    $$select v ->> 'description', (v ->> 'amount')::bigint, v ->> 'void_reason'
      from r, jsonb_array_elements(r.data -> 'voided') v where r.name = 'feb'$$,
    $$values ('Typo'::text, 999999::bigint, 'Typed twice'::text)$$,
    'voided rows are listed apart');

insert into r values ('q1', public.finance_report('2024-01-15', '2024-03-10'));
select results_eq(
    $$select (f ->> 'opening_balance')::bigint, (f ->> 'opening_entries')::bigint,
             (f ->> 'income')::bigint, (f ->> 'closing_balance')::bigint
      from pg_temp.fund('q1', 'general') f$$,
    $$values (0::bigint, 10000000::bigint, 7500000::bigint, 11600000::bigint + 2000000)$$,
    'a quarter: whole months, the opening entry counted on its own');
select is(
    (select count(*)::int from r, jsonb_array_elements(r.data -> 'months') m
     where r.name = 'q1' and (m ->> 'fund_id')::uuid = pg_temp.id('general')),
    3, 'one row per month with movements, for the year view');
select throws_ok($$select public.finance_report('2024-03-01', '2024-01-01')$$, '22023', null,
    'a period ends after it starts');

-- Voiding changes the report --------------------------------------------------------------
select public.void_transaction(t.id, 'Test', t.version) from public.finance_transactions t
where t.description = 'Feb rent';
select is(
    (public.finance_report('2024-02-01', '2024-02-01') -> 'funds')
        @> jsonb_build_array(jsonb_build_object('fund_id', pg_temp.id('general'), 'closing_balance', 12600000)),
    true, 'a voided expense no longer counts');

-- Who sees what -----------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok($$select public.finance_report('2024-02-01', '2024-02-01')$$,
    'Core Team (finance.view) reads the detailed report');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok($$select public.finance_report('2024-02-01', '2024-02-01')$$, '42501', null,
    'the Secretary (summary level) does not');
select is((select count(*)::int from public.finance_transactions), 0, 'and reads no ledger row');
select is((select count(*)::int from public.funds), 0, 'nor any fund');
select results_eq(
    $$select income, expense, closing_balance from public.finance_summary(2024)
      where fund_id = pg_temp.id('general') and month = '2024-02-01'$$,
    $$values (2500000::bigint, 400000::bigint, 12600000::bigint)$$,
    'but sees the totals of the general fund for February');
select is(
    (select count(*)::int from public.finance_summary(2024) where fund_id = pg_temp.id('general')),
    12, 'twelve months a fund');
select is(
    (select closing_balance from public.finance_summary(2024)
     where fund_id = pg_temp.id('general') and month = '2024-12-01'),
    14600000::bigint, 'the balance carries through the months without movements');
select throws_ok($$select * from public.finance_summary(1999)$$, '22023', null, 'a year is checked');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select lives_ok($$select * from public.finance_summary(2024)$$, 'Personnel see the totals');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000011');
select throws_ok($$select * from public.finance_summary(2024)$$, '42501', null,
    'a disabled account sees nothing');
reset role;

-- Donor names ------------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
with p as (select id from public.person_lookup('a') limit 1) insert into ids select 'donor', id from p;
insert into public.finance_transactions (occurred_on, kind, fund_id, account_id, amount, donor_person_id)
values ('2024-03-10', 'income', pg_temp.id('general'), pg_temp.id('cash'), 500000, pg_temp.id('donor'));
select is((select count(*)::int from public.finance_donor_names(array[pg_temp.id('donor')])), 1,
    'the Treasurer reads the donor''s name');
select is(
    (select count(*)::int from public.finance_donor_names(
        array(select '00000000-0000-4000-8000-000000000000'::uuid union all
              select pg_temp.id('donor')))),
    1, 'only donors, not any person');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(format($$select * from public.finance_donor_names(array['%s'::uuid])$$, pg_temp.id('donor')),
    '42501', null, 'a leader reads no donor');

-- Comments and reviews (D18) -----------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is(public.can_comment_finance(), false,
    'Core Team does not comment while the Treasury group does not report to them');
reset role;
update public.finance_settings set treasury_group_id =
    (select id from public.groups where name_en = 'Translation Team');
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is(public.can_comment_finance(), true,
    'the Core Team member the Treasury group reports to comments');
with c as (insert into public.finance_report_comments (month, body)
           values ('2024-02-01', 'Why was rent paid twice?') returning id)
insert into ids select 'comment', id from c;
insert into public.finance_report_reviews (month) values ('2024-02-01');
select results_eq(
    $$select author_id, reviewer_id from public.finance_report_comments c, public.finance_report_reviews v
      where c.id = pg_temp.id('comment') and v.month = '2024-02-01'$$,
    $$values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'aaaaaaaa-0000-4000-8000-000000000002'::uuid)$$,
    'a comment and a review, under their name');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select lives_ok(
    $$insert into public.finance_report_comments (month, body) values ('2024-02-01', 'One was voided')$$,
    'the Treasurer answers (finance.comment)');
update public.finance_report_comments set body = 'changed' where id = pg_temp.id('comment');
select is((select body from public.finance_report_comments where id = pg_temp.id('comment')),
    'Why was rent paid twice?', 'nobody edits someone else''s comment');

-- T013: a reviewer who wrote nothing is still named on the report (finance_actor_names()).
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is((select count(*)::int from public.finance_actor_names(array['aaaaaaaa-0000-4000-8000-000000000001'::uuid])),
    0, 'the Head Unit has no name in finance before acting');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.finance_report_reviews (month) values ('2024-02-01');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is((select full_name from public.finance_actor_names(array['aaaaaaaa-0000-4000-8000-000000000001'::uuid])),
    'Fake Pastoral Team', 'a reviewer is named on the report, comment or not');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$insert into public.finance_report_comments (month, body) values ('2024-02-01', 'x')$$,
    '42501', null, 'a leader does not comment');
select is((select count(*)::int from public.finance_report_comments), 0, 'nor reads the comments');
reset role;
select throws_ok(
    $$delete from public.finance_report_comments where id = pg_temp.id('comment')$$,
    '55000', null, 'comments are never deleted');

select * from finish();
rollback;
