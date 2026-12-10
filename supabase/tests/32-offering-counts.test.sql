-- 006-finance T003 (spec US2, US3; plan D8): offering counts confirmed by a second person,
-- posted once by the Treasurer, returned to confirmed when the posting is voided.
-- Fake accounts (fake-data/seed/01-users.sql): deacon …02 (Core Team, finance.view),
-- leader …03, treasurer …05, secretary …06, counter …08, multi …10 (Media and counter).
begin;
select plan(44);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.id(n text) returns uuid language sql as $$ select id from ids where name = n $$;
grant execute on function pg_temp.id(text) to authenticated;
create function pg_temp.version(n text) returns int language sql as $$
    select version from public.offering_counts where id = pg_temp.id(n)
$$;
grant execute on function pg_temp.version(text) to authenticated;

-- Configuration (Treasurer) -------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
with f as (insert into public.funds (name_en) values ('Test count fund') returning id)
insert into ids select 'fund', id from f;
with f as (insert into public.funds (name_en) values ('Test count missions') returning id)
insert into ids select 'missions', id from f;
with f as (insert into public.funds (name_en) values ('Test old fund') returning id)
insert into ids select 'old', id from f;
update public.funds set archived_at = now() where id = pg_temp.id('old');
with a as (insert into public.money_accounts (kind, name) values ('cash', 'Test count cash') returning id)
insert into ids select 'cash', id from a;

-- A counter makes a count ------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
with c as (insert into public.offering_counts (service_date, service_name)
           values ('2025-05-04', 'Test Sunday service') returning id)
insert into ids select 'count', id from c;
select results_eq(
    $$select status, created_by, version from public.offering_counts where id = pg_temp.id('count')$$,
    $$values ('pending'::text, 'aaaaaaaa-0000-4000-8000-000000000008'::uuid, 1)$$,
    'a new count is pending, made by the counter');
select lives_ok(
    $$insert into public.offering_count_lines (count_id, fund_id, amount)
      values (pg_temp.id('count'), pg_temp.id('fund'), 2500000)$$,
    'the counter adds the total for the offering fund');
select is(pg_temp.version('count'), 2, 'a line moves the count version');
select throws_ok(
    $$insert into public.offering_count_lines (count_id, fund_id, amount)
      values (pg_temp.id('count'), pg_temp.id('old'), 1000)$$,
    '22023', null, 'not into an archived fund');
select throws_ok(
    $$insert into public.offering_count_lines (count_id, fund_id, amount)
      values (pg_temp.id('count'), pg_temp.id('missions'), 0)$$,
    '23514', null, 'amounts are above zero');
select throws_ok(
    $$update public.offering_counts set status = 'confirmed' where id = pg_temp.id('count')$$,
    '42501', null, 'the status column is not the counter''s to write');
select throws_ok(
    format($$select public.confirm_offering_count('%s', %s)$$, pg_temp.id('count'), pg_temp.version('count')),
    '42501', null, 'nobody confirms their own count');
select throws_ok(
    $$delete from public.offering_count_lines where count_id = pg_temp.id('count')$$,
    '42501', null, 'lines are never deleted');

-- Who sees it --------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
select is((select count(*)::int from public.offering_counts where id = pg_temp.id('count')), 1,
    'another counter sees a pending count');
select is((select count(*)::int from public.offering_count_lines where count_id = pg_temp.id('count')), 1,
    'and its lines');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is((select count(*)::int from public.offering_counts), 0, 'a leader sees no count');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is((select count(*)::int from public.offering_count_lines), 0, 'the Secretary sees no line');
select throws_ok(
    $$insert into public.offering_counts (service_date, service_name) values ('2025-05-04', 'x')$$,
    '42501', null, 'the Secretary makes no count');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select is((select count(*)::int from public.offering_counts where id = pg_temp.id('count')), 1,
    'Core Team (finance.view) sees every count');

-- The second counter: mismatch, correction, confirmation ---------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
update public.offering_counts set note = 'not mine' where id = pg_temp.id('count');
select is((select note from public.offering_counts where id = pg_temp.id('count')), null,
    'a counter does not edit someone else''s count');
select throws_ok(
    format($$select public.mark_count_mismatch('%s', ' ', %s)$$, pg_temp.id('count'), pg_temp.version('count')),
    '22023', null, 'a mismatch needs a note');
select lives_ok(
    format($$select public.mark_count_mismatch('%s', 'I count 2,450,000', %s)$$,
           pg_temp.id('count'), pg_temp.version('count')),
    'the second counter reports a mismatch');
select is((select count(*)::int from public.offering_counts where id = pg_temp.id('count')), 0,
    'the count leaves the second counter''s list');
select throws_ok(
    format($$select public.confirm_offering_count('%s', 0)$$, pg_temp.id('count')),
    '55000', null, 'a count in mismatch cannot be confirmed');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
select results_eq(
    $$select status, mismatch_note from public.offering_counts where id = pg_temp.id('count')$$,
    $$values ('mismatch'::text, 'I count 2,450,000'::text)$$,
    'the count goes back to its maker with the note');
update public.offering_count_lines set amount = 2450000 where count_id = pg_temp.id('count');
select results_eq(
    $$select c.status, l.amount from public.offering_counts c
      join public.offering_count_lines l on l.count_id = c.id where c.id = pg_temp.id('count')$$,
    $$values ('pending'::text, 2450000::bigint)$$,
    'correcting the amount sends the count back for confirmation');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
select throws_ok(
    format($$select public.confirm_offering_count('%s', %s)$$, pg_temp.id('count'), pg_temp.version('count') - 1),
    '40001', null, 'a confirmation of amounts that changed since is refused');
select lives_ok(
    format($$select public.confirm_offering_count('%s', %s)$$, pg_temp.id('count'), pg_temp.version('count')),
    'the second counter confirms');
select results_eq(
    $$select status, confirmed_by from public.offering_counts where id = pg_temp.id('count')$$,
    $$values ('confirmed'::text, 'aaaaaaaa-0000-4000-8000-000000000010'::uuid)$$,
    'confirmed, with both names kept');
select throws_ok(
    format($$select public.confirm_offering_count('%s', %s)$$, pg_temp.id('count'), pg_temp.version('count')),
    '55000', null, 'a second confirmation at the same time is refused (only one is written)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
update public.offering_counts set service_name = 'changed' where id = pg_temp.id('count');
select is((select service_name from public.offering_counts where id = pg_temp.id('count')),
    'Test Sunday service', 'a confirmed count cannot be edited');
update public.offering_count_lines set amount = 1 where count_id = pg_temp.id('count');
select is((select amount from public.offering_count_lines where count_id = pg_temp.id('count')),
    2450000::bigint, 'nor its lines');
reset role;
select set_config('finance.internal', 'on', true);
select throws_ok(
    $$update public.offering_counts set confirmed_by = created_by where id = pg_temp.id('count')$$,
    '23514', null, 'the table itself refuses the same person twice');
select set_config('finance.internal', 'off', true);

-- Posting (Treasurer) -----------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
select throws_ok(
    format($$select public.post_offering_count('%s', '%s', %s)$$,
           pg_temp.id('count'), pg_temp.id('cash'), pg_temp.version('count')),
    '42501', null, 'counters do not post');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select lives_ok(
    format($$select public.post_offering_count('%s', '%s', %s)$$,
           pg_temp.id('count'), pg_temp.id('cash'), pg_temp.version('count')),
    'the Treasurer posts the confirmed count');
select results_eq(
    $$select occurred_on, kind, fund_id, account_id, amount, description
      from public.finance_transactions where offering_count_id = pg_temp.id('count')$$,
    $$values ('2025-05-04'::date, 'income'::text, pg_temp.id('fund'), pg_temp.id('cash'),
              2450000::bigint, 'Test Sunday service'::text)$$,
    'one income row per fund, dated the service day, linked to the count');
select is((select status from public.offering_counts where id = pg_temp.id('count')), 'posted',
    'the count is posted');
select throws_ok(
    format($$select public.post_offering_count('%s', '%s', %s)$$,
           pg_temp.id('count'), pg_temp.id('cash'), pg_temp.version('count')),
    '55000', null, 'a count is posted once');
select throws_ok(
    $$update public.finance_transactions set amount = 1 where offering_count_id = pg_temp.id('count')$$,
    '55000', null, 'the posted amounts change only by voiding');

-- Voiding returns the count --------------------------------------------------------------------
insert into ids select 'tx', id from public.finance_transactions where offering_count_id = pg_temp.id('count');
select lives_ok(
    format($$select public.void_transaction('%s', 'Wrong money account', %s)$$, pg_temp.id('tx'),
           (select version from public.finance_transactions where id = pg_temp.id('tx'))),
    'the Treasurer voids the posting');
select results_eq(
    $$select status, posted_at is null from public.offering_counts where id = pg_temp.id('count')$$,
    $$values ('confirmed'::text, true)$$,
    'the count is confirmed again, ready to post');
select lives_ok(
    format($$select public.post_offering_count('%s', '%s', %s)$$,
           pg_temp.id('count'), pg_temp.id('cash'), pg_temp.version('count')),
    'and can be posted again');
select is(
    (select count(*)::int from public.finance_transactions
     where offering_count_id = pg_temp.id('count') and voided_at is null),
    1, 'only the new posting counts');

-- A count with two funds, posted into a closed month ------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000010');
with c as (insert into public.offering_counts (service_date, service_name)
           values ('2025-04-27', 'Test April service') returning id)
insert into ids select 'april', id from c;
insert into public.offering_count_lines (count_id, fund_id, amount) values
    (pg_temp.id('april'), pg_temp.id('fund'), 1000000),
    (pg_temp.id('april'), pg_temp.id('missions'), 300000);
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000008');
select lives_ok(
    format($$select public.confirm_offering_count('%s', %s)$$, pg_temp.id('april'), pg_temp.version('april')),
    'the other counter confirms a two-fund count');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select public.close_period('2025-04-01');
select throws_ok(
    format($$select public.post_offering_count('%s', '%s', %s)$$,
           pg_temp.id('april'), pg_temp.id('cash'), pg_temp.version('april')),
    '55000', null, 'a count cannot be posted into a closed month');
select is((select status from public.offering_counts where id = pg_temp.id('april')), 'confirmed',
    'and stays confirmed');
reset role;

-- Nothing deleted, everything logged -----------------------------------------------------------
select throws_ok(
    $$delete from public.offering_counts where id = pg_temp.id('count')$$,
    '55000', null, 'counts are never deleted, even with the secret key');
select ok(
    exists (select 1 from audit.log where table_name = 'public.offering_count_lines'
            and action = 'update' and old_data ->> 'amount' = '2500000'),
    'the correction is in the audit log');
select is(
    (select count(*)::int from audit.table_permissions where permission_code = 'finance.view'
     and table_name in ('public.offering_counts', 'public.offering_count_lines')),
    2, 'count audit rows are shown to finance.view only');

select * from finish();
rollback;
