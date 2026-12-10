-- 004-members T034 (spec v1.5 US2, US3, US11; plan D31): every change to someone else's
-- record or household goes through a request. Who sends for whom, who reviews what, never
-- one's own; Secretary and System admin add people but edit nothing.
-- Fake data (fake-data/seed): deacon@ (…02) is Nguyễn Văn An (…01), lead of Son Tra
-- (Mary Smith …08) and Core Team for Media (Hoàng Gia Huy …11, Emily …14) and Translation.
-- leader@ (…03) leads Hai Chau (Huy is its deputy; Phạm Thị Hoa …04, John Smith …07).
-- coreleader@ (…13) and pastoral@ (…01, Head Unit) see everyone. Ngô Quốc Bảo (…13, past
-- member) is in no current group; Đặng Đức Đạt (…09) is in Son Tra. Households: An's
-- (cccc…01: An, Hoa, Khang), the Smiths' (cccc…03), Đạt's (cccc…04).
begin;
select plan(48);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table ids (name text primary key, id uuid) on commit drop;
grant select, insert on ids to authenticated;

-- Secretary and System admin: add, never edit ---------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select lives_ok(
    $$insert into public.people (full_name, faith) values ('Fake Thư Ký Thêm', 'believer')$$,
    'secretary adds a person (members.create)');
select throws_ok(
    $$update public.people set phone = '0900 999 999' where id = 'bbbbbbbb-0000-4000-8000-000000000004'$$,
    '42501', null, 'secretary does not edit a record');
select throws_ok(
    $$insert into public.households (name) values ('Fake Household')$$,
    '42501', null, 'secretary does not create households directly');
select throws_ok(
    $$update public.households set name = 'Fake' where id = 'cccccccc-0000-4000-8000-000000000001'$$,
    '42501', null, 'secretary does not edit households');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000004', '{"phone": "0900 999 999"}')$$,
    '42501', null, 'secretary sends no change request');
select ok(not public.member_change_scope('bbbbbbbb-0000-4000-8000-000000000004'),
    'secretary: nobody in scope');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select throws_ok(
    $$select public.request_household_change('cccccccc-0000-4000-8000-000000000001', '{"name": "Fake"}')$$,
    '42501', null, 'System admin sends no change request');
select throws_ok('select * from public.pending_member_changes()', '42501', null,
    'System admin does not review');

-- Scopes ------------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select ok(public.member_change_scope('bbbbbbbb-0000-4000-8000-000000000011'),
    'Core Team: a member of a ministry reporting to them');
select ok(public.member_change_scope('bbbbbbbb-0000-4000-8000-000000000008'),
    'Core Team: a member of the small group they lead');
select ok(not public.member_change_scope('bbbbbbbb-0000-4000-8000-000000000004'),
    'Core Team: not someone in another group');
select ok(not public.member_change_scope('bbbbbbbb-0000-4000-8000-000000000013'),
    'Core Team: not someone in no group');
select ok(public.member_change_oversight('bbbbbbbb-0000-4000-8000-000000000011'),
    'Core Team oversees the ministry member');
select ok(not public.member_change_oversight('bbbbbbbb-0000-4000-8000-000000000008'),
    'but not the small group they lead (small groups report to the Core Team Leader)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select ok(public.member_change_scope('bbbbbbbb-0000-4000-8000-000000000013'),
    'Head Unit: anyone, also someone in no group');
select ok(public.member_change_oversight('bbbbbbbb-0000-4000-8000-000000000013'),
    'Head Unit oversees anyone');

-- Lead sends, the overseeing Core Team approves ---------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
insert into ids values ('huy_phone', public.request_member_change(
    'bbbbbbbb-0000-4000-8000-000000000011', '{"phone": "0900 111 011"}'));
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000011', '{"phone": "0900 111 012"}', 999)$$,
    '40001', null, 'a form opened on an older version is refused');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select results_eq(
    $$select person_name from public.pending_member_changes()$$,
    $$values ('Hoàng Gia Huy')$$,
    'Core Team lists only the requests about people they oversee');
select is(public.pending_member_change_count(), 1, 'and counts only those');
select results_eq(
    $$select count(*)::int from public.member_change_requests$$,
    $$values (1)$$,
    'Core Team reads only the requests they may review (or sent)');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'huy_phone'), true)$$,
    'Core Team approves a request about a ministry member');
reset role;
select is((select phone from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000011'),
    '0900 111 011', 'the record changes');
set local role authenticated;

-- Never one's own ---------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
insert into ids values ('own', public.request_member_change(
    'bbbbbbbb-0000-4000-8000-000000000014', '{"other_name": "Em"}'));
select throws_ok(
    $$select public.review_member_change((select id from ids where name = 'own'), true)$$,
    '42501', null, 'Core Team cannot approve their own request');
select is_empty(
    $$select 1 from public.pending_member_changes() where id = (select id from ids where name = 'own')$$,
    'their own request is not in their list');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'own'), true)$$,
    'the Core Team Leader approves it');

-- Every field of the person form --------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
insert into ids values ('full_form', public.request_member_change(
    'bbbbbbbb-0000-4000-8000-000000000013',
    '{"faith": "believer", "activity": "moved_away", "note": "Fake: moved", "consent_on": "2026-12-01"}'));
select is(
    (select changes from public.member_change_requests where id = (select id from ids where name = 'full_form')),
    '{"faith": {"old": "non_believer", "new": "believer"}, "activity": {"old": "active", "new": "moved_away"},
      "note": {"old": null, "new": "Fake: moved"}, "consent_on": {"old": null, "new": "2026-12-01"}}'::jsonb,
    'faith, activity, note and consent go through requests');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000013', '{"faith": null}')$$,
    '23514', null, 'faith stays required');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000013', '{"household_relation": "head"}')$$,
    '23514', null, 'a relation needs a household');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000013',
      '{"household_id": "cccccccc-0000-4000-8000-0000000000ff", "household_relation": "head"}')$$,
    'P0002', null, 'an unknown household is refused');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'full_form'), true)$$,
    'the Core Team Leader approves the Head Unit''s request');
reset role;
select is(
    (select row(faith, activity, note, consent_on)::text from public.people
     where id = 'bbbbbbbb-0000-4000-8000-000000000013'),
    '(believer,moved_away,"Fake: moved",2026-12-01)', 'every field is applied');
set local role authenticated;

-- Households ----------------------------------------------------------------------------------
-- Move into an existing household.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
insert into ids values ('move', public.request_member_change(
    'bbbbbbbb-0000-4000-8000-000000000009',
    '{"household_id": "cccccccc-0000-4000-8000-000000000001", "household_relation": "parent"}'));
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'move'), true)$$,
    'moving someone to another household is approved like any change');
reset role;
select is(
    (select household_id::text || ':' || household_relation from public.people
     where id = 'bbbbbbbb-0000-4000-8000-000000000009'),
    'cccccccc-0000-4000-8000-000000000001:parent', 'the person moved');
select is(
    (select count(*)::int from public.people where household_id = 'cccccccc-0000-4000-8000-000000000004'),
    1, 'and left the old household');
set local role authenticated;

-- A new household: the lead asks for John to start one.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
insert into ids values ('new_household', public.request_member_change(
    'bbbbbbbb-0000-4000-8000-000000000007',
    '{"household_relation": "head", "new_household": {"name": " Fake Nhà Mới ", "address": "1 Fake Road"}}'));
select is(
    (select changes from public.member_change_requests where id = (select id from ids where name = 'new_household')),
    '{"household_id": {"old": "cccccccc-0000-4000-8000-000000000003", "new": null},
      "new_household": {"old": null, "new": {"name": "Fake Nhà Mới", "address": "1 Fake Road"}}}'::jsonb,
    'a new household is stored in the request, the old one is left');
select throws_ok(
    $$select public.request_member_change('bbbbbbbb-0000-4000-8000-000000000007',
      '{"household_relation": "head", "new_household": {"name": " "}}')$$,
    '23514', null, 'a new household needs a name');
select is(
    (select count(*)::int from public.households where name = 'Fake Nhà Mới'),
    0, 'no household is created before approval');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'new_household'), true)$$,
    'approving creates the household');
reset role;
select is(
    (select h.name || ':' || p.household_relation from public.people p
     join public.households h on h.id = p.household_id
     where p.id = 'bbbbbbbb-0000-4000-8000-000000000007'),
    'Fake Nhà Mới:head', 'John is in the new household');
set local role authenticated;

-- A household's name: the Core Team sends for An's household (An is in their scope), the
-- Core Team Leader approves (the Core Team does not oversee anyone in it).
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
insert into ids values ('household_name', public.request_household_change(
    'cccccccc-0000-4000-8000-000000000001', '{"name": "Fake Gia đình An", "address": null}'));
select ok(
    (select household_id = 'cccccccc-0000-4000-8000-000000000001' and person_id is null
     from public.member_change_requests where id = (select id from ids where name = 'household_name')),
    'a household request is about the household');
select throws_ok(
    $$select public.review_member_change((select id from ids where name = 'household_name'), true)$$,
    '42501', null, 'the sender cannot approve it');
select throws_ok(
    $$select public.request_household_change('cccccccc-0000-4000-8000-000000000004', '{"name": "Fake"}')$$,
    '42501', null, 'not for a household with nobody in their scope');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select results_eq(
    $$select household_name, current_values ->> 'name', base_version = current_version
      from public.pending_member_changes() where id = (select id from ids where name = 'household_name')$$,
    $$values ('Gia đình anh An (giả)', 'Gia đình anh An (giả)', true)$$,
    'the reviewer sees the household and its current values');
select lives_ok(
    $$select public.review_member_change((select id from ids where name = 'household_name'), true)$$,
    'the Core Team Leader approves');
reset role;
select is(
    (select name || ':' || coalesce(address, '-') || ':' || version from public.households
     where id = 'cccccccc-0000-4000-8000-000000000001'),
    'Fake Gia đình An:-:2', 'the household changes and its version goes up');

-- Audit: the sender on the request, the reviewer on the household and the record.
select ok(
    exists (select 1 from audit.log
            where table_name = 'public.households' and action = 'update'
              and record_id = 'cccccccc-0000-4000-8000-000000000001'
              and actor_id = 'aaaaaaaa-0000-4000-8000-000000000013'),
    'the household change is logged under the reviewer');
select ok(
    exists (select 1 from audit.log
            where table_name = 'public.households' and action = 'insert'
              and new_data ->> 'name' = 'Fake Nhà Mới'
              and actor_id = 'aaaaaaaa-0000-4000-8000-000000000013'),
    'a household created on approval is logged under the reviewer');

-- The sender sees their household request with its name.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select results_eq(
    $$select household_name, status from public.my_member_change_requests()
      where id = (select id from ids where name = 'household_name')$$,
    $$values ('Fake Gia đình An', 'approved')$$,
    'the sender sees the household request and its status');

select * from finish();
rollback;
