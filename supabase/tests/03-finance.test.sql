-- Finance report files (spec decision 76) and expense requests. Staff read and send
-- requests; Head Unit / Core Team upload, edit, delete, review and mark as paid.
-- Accounts: deacon …02, leader …03, staff …04, core team leader …13.
begin;
select plan(21);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.request() returns public.expense_requests language sql as $$
    select r from public.expense_requests r where r.purpose = 'Fake guitar strings';
$$;

set local role authenticated;

-- Core Team ------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.finance_reports (month, title, file_path, file_name, file_size)
      values ('2026-11-01', 'Fake November report',
              'f0f0f0f0-0000-4000-8000-000000000001.xlsx', 'november.xlsx', 1000)$$,
    'Core Team files a report under a month');
select lives_ok(
    $$update public.finance_reports set note = 'Fake note' where title = 'Fake November report'$$,
    'Core Team edits its details');
select throws_ok(
    $$update public.finance_reports set file_path = 'f0f0f0f0-0000-4000-8000-000000000002.pdf'
       where title = 'Fake November report'$$,
    '42501', null, 'the file behind a report is never swapped');
select throws_ok(
    $$insert into public.finance_reports (month, title, file_path, file_name, file_size)
      values ('2026-11-15', 'Fake', 'f0f0f0f0-0000-4000-8000-000000000003.pdf', 'a.pdf', 1)$$,
    '23514', null, 'a month is its first day');
select throws_ok(
    $$insert into public.finance_reports (month, title, file_path, file_name, file_size)
      values ('2026-11-01', 'Fake', 'f0f0f0f0-0000-4000-8000-000000000004.docx', 'a.docx', 1)$$,
    '23514', null, 'only PDF and Excel files');
select is((select created_by from public.finance_reports where title = 'Fake November report'),
    'aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'who uploaded it is recorded');

-- Staff ----------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from public.finance_reports where title = 'Fake November report'),
    1, 'Staff reads report files');
select is((select count(*)::int from public.finance_actor_names(
        array['aaaaaaaa-0000-4000-8000-000000000002'::uuid])),
    1, 'and the name of who uploaded them');
select throws_ok(
    $$insert into public.finance_reports (month, title, file_path, file_name, file_size)
      values ('2026-11-01', 'Fake', 'f0f0f0f0-0000-4000-8000-000000000005.pdf', 'a.pdf', 1)$$,
    '42501', null, 'Staff does not add report files');
select is_empty(
    $$update public.finance_reports set title = 'Changed' where title = 'Fake November report' returning id$$,
    'Staff does not edit them');
select is_empty(
    $$delete from public.finance_reports where title = 'Fake November report' returning id$$,
    'Staff does not delete them');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select lives_ok(
    $$select public.submit_expense_request('Fake guitar strings', 300000, 'dddddddd-0000-4000-8000-000000000001')$$,
    'Staff sends an expense request');
select throws_ok(
    $$select public.review_expense_request(r.id, true, null, r.version) from pg_temp.request() r$$,
    '42501', null, 'Staff does not review expense requests');

-- Reviewing and paying -------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$select public.pay_expense_request(r.id, 290000, '2026-12-20', r.version) from pg_temp.request() r$$,
    '55000', null, 'a request is not paid before it is approved');
select lives_ok(
    $$select public.review_expense_request(r.id, true, null, r.version) from pg_temp.request() r$$,
    'Core Team approves an expense request');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$select public.pay_expense_request(r.id, 290000, '2026-12-20', r.version) from pg_temp.request() r$$,
    '42501', null, 'Staff does not mark a request as paid');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$select public.pay_expense_request(r.id, 290000, '2026-12-20', r.version) from pg_temp.request() r$$,
    'Core Team marks it as paid');
select is((select row(r.status, r.paid_amount, r.paid_on)::text from pg_temp.request() r),
    row('paid', 290000, date '2026-12-20')::text, 'with the amount and the day');

select isnt_empty(
    $$delete from public.finance_reports where title = 'Fake November report' returning id$$,
    'Core Team deletes a report file');

reset role;
select is((select count(*)::int from audit.log
           where table_name = 'public.finance_reports'
             and coalesce(new_data, old_data) ->> 'title' = 'Fake November report'), 3,
    'adding, editing and deleting are in the audit log');
select throws_ok(
    $$delete from public.expense_requests where purpose = 'Fake guitar strings'$$,
    '55000', null, 'an expense request is never deleted');

select * from finish();
rollback;
