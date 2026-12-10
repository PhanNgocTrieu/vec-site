-- 004-members T024 (spec US11, plan D20): a group lead asks for changes to a member's
-- record; the record changes only when a reviewer approves, once; rejecting needs a reason
-- and changes nothing. Since T034 (plan D31) deputies and Core Team send too, System admin
-- no longer reviews; scopes in detail: 27-all-changes-by-request.test.sql.
-- Fake data (fake-data/seed): leader@ (…03) is Lê Hoàng Long, lead of Hải Châu (dddd…01):
-- deputy Hoàng Gia Huy (…11), members Phạm Thị Hoa (…04), John Smith (…07), past member
-- …13. Nguyễn Văn An (…01) leads Sơn Trà and is the deacon@ account (Core Team). One
-- seeded pending request (9e9e…01): Hoa's phone.
begin;
select plan(37);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;

-- anon ---------------------------------------------------------------------------------------
set local role anon;
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000004', '{"phone": "1"}')$$,
    '42501', null, 'anon cannot send a request');
select throws_ok('select * from public.member_change_requests', '42501', null,
    'anon cannot read requests');
reset role;

-- Group lead (leader@, Long) ---------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');

insert into ids values ('other_name', public.request_member_change(
    'bbbbbbbb-0000-4000-8000-000000000007',
    '{"full_name": "John Smith", "other_name": "  Johnny  ", "phone": ""}'));
select is(
    (select changes from public.member_change_requests where id = (select id from ids where name = 'other_name')),
    '{"other_name": {"old": null, "new": "Johnny"}}'::jsonb,
    'the request keeps only changed fields, trimmed, with old values from the record');
select is(
    (select other_name from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000007'),
    null, 'the record does not change when the request is sent');
select ok(
    (select r.base_version = p.version and r.status = 'pending'
       and r.requested_by = 'aaaaaaaa-0000-4000-8000-000000000003'
     from public.member_change_requests r join public.people p on p.id = r.person_id
     where r.id = (select id from ids where name = 'other_name')),
    'pending, sent by the lead, based on the current version');

select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000007', '{"full_name": "John Smith"}')$$,
    '22023', 'Nothing changed', 'a request without a change is refused');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000007', '{"profile_id": null}')$$,
    '22023', null, 'fields outside the person form are refused (D31)');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000007', '{"email": "not-an-email"}')$$,
    '23514', null, 'an invalid email is refused when sent');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000007', '{"birth_date": "2099-01-01"}')$$,
    '23514', null, 'a birth date in the future is refused');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000007', '{"birth_date": "soon"}')$$,
    '22007', null, 'a value that is not a date is refused');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000001', '{"phone": "0900 111 222"}')$$,
    '42501', null, 'not for someone outside the groups the lead leads');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000013', '{"phone": "0900 111 222"}')$$,
    '42501', null, 'not for a past member of the group');

select throws_ok(
    $$insert into public.member_change_requests (person_id, requested_by, changes, base_version)
      values ('bbbbbbbb-0000-4000-8000-000000000007', 'aaaaaaaa-0000-4000-8000-000000000003',
              '{"phone": {"old": null, "new": "1"}}', 1)$$,
    '42501', null, 'no direct insert');
select throws_ok(
    $$update public.member_change_requests set status = 'approved'$$,
    '42501', null, 'no direct update');
select throws_ok(
    $$select public.review_member_change((select id from ids where name = 'other_name'), true)$$,
    '42501', null, 'a lead cannot approve');
select throws_ok('select * from public.pending_member_changes()', '42501', null,
    'a lead cannot list pending requests');
select is(public.pending_member_change_count(), 0, 'a lead has no pending count');
select set_eq(
    $$select person_name, status from public.my_member_change_requests()$$,
    $$values ('Phạm Thị Hoa', 'pending'), ('John Smith', 'pending')$$,
    'the lead sees the requests they sent, with names');

-- Deputy: the fake Treasurer is linked for this test to Huy, deputy of Hải Châu.
reset role;
update public.people set profile_id = 'aaaaaaaa-0000-4000-8000-000000000005'
where id = 'bbbbbbbb-0000-4000-8000-000000000011';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select lives_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000004', '{"phone": "0900 111 222"}')$$,
    'a deputy sends a request too (D31)');
select is_empty(
    $$select 1 from public.member_change_requests where requested_by <> 'aaaaaaaa-0000-4000-8000-000000000005'$$,
    'and reads no one else''s requests');

-- Core Team (deacon@, An, who also leads Sơn Trà) and Secretary --------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000004', '{"phone": "0900 111 222"}')$$,
    '42501', null, 'Core Team sends nothing for people outside their groups');
select throws_ok(
    $$select public.review_member_change('9e9e9e9e-0000-4000-8000-000000000001', true)$$,
    '42501', null, 'Core Team cannot approve a request about someone they do not oversee');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok(
    $$select public.review_member_change('9e9e9e9e-0000-4000-8000-000000000001', true)$$,
    '42501', null, 'the Secretary cannot approve');

-- Reviewers -------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select is(public.pending_member_change_count(), 0, 'System admin no longer reviews (D31)');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is(public.pending_member_change_count(), 3, 'Head Unit: three pending');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select results_eq(
    $$select person_name, requested_by_name, base_version = current_version,
             current_values ->> 'phone'
      from public.pending_member_changes() where id = '9e9e9e9e-0000-4000-8000-000000000001'$$,
    $$values ('Phạm Thị Hoa', 'Fake Leader', true, '0900 000 004')$$,
    'Core Team Leader lists pending requests with the requester and current values');

select lives_ok(
    $$select public.review_member_change('9e9e9e9e-0000-4000-8000-000000000001', true)$$,
    'Core Team Leader approves');
select is(
    (select phone from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000004'),
    '0900 000 044', 'approving changes the record');
select ok(
    (select status = 'approved' and reviewed_by = 'aaaaaaaa-0000-4000-8000-000000000013'
       and reviewed_at is not null
     from public.member_change_requests where id = '9e9e9e9e-0000-4000-8000-000000000001'),
    'the request is approved by the reviewer');
select throws_ok(
    $$select public.review_member_change('9e9e9e9e-0000-4000-8000-000000000001', false, 'late')$$,
    '55000', null, 'a request is reviewed once');

-- The record changes after the request: the reviewer sees it.
reset role;
update public.people set other_name = 'J.' where id = 'bbbbbbbb-0000-4000-8000-000000000007';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select results_eq(
    $$select base_version < current_version, current_values ->> 'other_name'
      from public.pending_member_changes() where id = (select id from ids where name = 'other_name')$$,
    $$values (true, 'J.')$$,
    'a record changed after the request shows as changed, with the current value');

select throws_ok(
    $$select public.review_member_change((select id from ids where name = 'other_name'), false, '  ')$$,
    '22023', null, 'rejecting needs a reason');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'other_name'), false, 'Ask him first')$$,
    'reject with a reason');
select is(
    (select other_name from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000007'),
    'J.', 'rejecting leaves the record as it is');

-- Audit: the lead on the request, the reviewer on the record.
reset role;
select ok(
    (select actor_id = 'aaaaaaaa-0000-4000-8000-000000000003' from audit.log
     where table_name = 'public.member_change_requests' and action = 'insert'
       and record_id = (select id::text from ids where name = 'other_name')),
    'the audit log names the lead who sent the request');
select ok(
    exists (select 1 from audit.log
            where table_name = 'public.people' and action = 'update'
              and record_id = 'bbbbbbbb-0000-4000-8000-000000000004'
              and actor_id = 'aaaaaaaa-0000-4000-8000-000000000013'
              and new_data ->> 'phone' = '0900 000 044'),
    'and the reviewer who applied it to the record');

-- Erasing a person removes their requests and the audit rows about them.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select public.erase_person('bbbbbbbb-0000-4000-8000-000000000007', 'John Smith');
reset role;
select is_empty(
    $$select 1 from audit.log where table_name = 'public.member_change_requests'
      and 'bbbbbbbb-0000-4000-8000-000000000007' in (old_data ->> 'person_id', new_data ->> 'person_id')$$,
    'erasing a person removes their requests from the audit log');

select * from finish();
rollback;
