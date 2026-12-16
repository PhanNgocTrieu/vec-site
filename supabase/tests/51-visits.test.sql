-- 009-ministries T002 (plan D11, D12, D17): who plans visits, what the visitor may change,
-- and erasing a person on request. Fake data (fake-data/seed/03-members.sql, 04-groups.sql,
-- 05-org-chart.sql):
--   pastoral …01: everyone.
--   deacon …02 (person …01): Media Team reports to them (members …11, …14); leads Son Tra
--     (…01, …08, …09, …15).
--   leader …03 leads Hai Chau (…03, …04, …07, …11); secretary …06 leads Worship (…02; …12
--     moved away).
--   media …07: the visitor below; treasurer …05, sysadmin …09: no visits.
--   Ngô Quốc Bảo (…13) is in no group.
begin;
select plan(25);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.u(n int) returns uuid language sql as $$
    select ('aaaaaaaa-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.p(n int) returns uuid language sql as $$
    select ('bbbbbbbb-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;

set local role authenticated;

-- Who plans (D11)
select pg_temp.act_as(pg_temp.u(1)::text);
select lives_ok(
    $$with r as (insert into public.visits (person_id, visitor_id, planned_on, method)
      values (pg_temp.p(13), pg_temp.u(2), current_date + 3, 'home') returning id)
      insert into ids select 'bao', id from r$$,
    'the Head Unit plans a visit to anyone');
select pg_temp.act_as(pg_temp.u(2)::text);
select lives_ok(
    $$with r as (insert into public.visits (person_id, visitor_id, planned_on, method)
      values (pg_temp.p(14), pg_temp.u(7), current_date + 1, 'phone') returning id)
      insert into ids select 'emily', id from r$$,
    'Core Team plans a visit to a member of a ministry that reports to them');
select throws_ok(
    $$insert into public.visits (person_id, visitor_id, planned_on) values (pg_temp.p(4), pg_temp.u(2), current_date)$$,
    '42501', null, 'Core Team cannot plan for a group that does not report to them');
select throws_ok(
    $$insert into public.visits (person_id, visitor_id, planned_on) values (pg_temp.p(8), pg_temp.u(12), current_date)$$,
    '22023', null, 'the visitor must be an active admin user');
select pg_temp.act_as(pg_temp.u(3)::text);
select lives_ok(
    $$insert into public.visits (person_id, visitor_id, planned_on, method)
      values (pg_temp.p(4), pg_temp.u(3), current_date, 'church')$$,
    'a group lead plans a visit to a member of their group');
select throws_ok(
    $$insert into public.visits (person_id, visitor_id, planned_on) values (pg_temp.p(8), pg_temp.u(3), current_date)$$,
    '42501', null, 'a group lead cannot plan for someone outside their group');
select is(
    (select count(*)::int from public.visit_overview()), 4,
    'a group lead''s overview lists the four members of their group');
select is(
    (select array_agg(full_name) from public.visit_candidates('pham')), array['Phạm Thị Hoa'],
    'a group lead picks from their own members, by name without accents');
select pg_temp.act_as(pg_temp.u(6)::text);
select is(
    (select count(*)::int from public.visit_candidates()), 1,
    'people who moved away are not offered');

-- Reading
select pg_temp.act_as(pg_temp.u(5)::text);
select ok(
    not exists (select 1 from public.visits where id in (select id from ids)),
    'the Treasurer reads no visits');
select pg_temp.act_as(pg_temp.u(9)::text);
select ok(
    not exists (select 1 from public.visits where id in (select id from ids))
    and not exists (select public.visit_person_ids()),
    'the System admin reads no visits and plans for nobody');

-- The visitor (D11)
select pg_temp.act_as(pg_temp.u(7)::text);
select is(
    (select row(person_name, mine, can_plan)::text from public.visit_list()
     where id = (select id from ids where name = 'emily')),
    '("Emily Fake",t,f)', 'the visitor sees their visit with the person''s name');
select throws_ok(
    $$update public.visits set status = 'visited' where id = (select id from ids where name = 'emily')$$,
    '22023', null, 'a visit marked done needs its date');
select throws_ok(
    $$update public.visits set status = 'visited', visited_on = current_date + 1
      where id = (select id from ids where name = 'emily')$$,
    '22023', null, 'a visit cannot be in the future');
update public.visits set status = 'visited', visited_on = current_date, method = 'home',
    follow_up = 'Fake: call again next month'
where id = (select id from ids where name = 'emily');
select is(
    (select row(status, visited_on = current_date, version)::text from public.visits
     where id = (select id from ids where name = 'emily')),
    '(visited,t,2)', 'the visitor records the visit and its date');
select throws_ok(
    $$update public.visits set planned_on = current_date + 9 where id = (select id from ids where name = 'emily')$$,
    '42501', null, 'the visitor does not move the planned date');
delete from public.visits where id = (select id from ids where name = 'emily');
select ok(
    exists (select 1 from public.visits where id = (select id from ids where name = 'emily')),
    'the visitor cannot remove the visit');
update public.visits set status = 'waiting' where id = (select id from ids where name = 'emily');
select ok(
    (select visited_on is null from public.visits where id = (select id from ids where name = 'emily')),
    'back to waiting, the visit date is cleared');

-- Overview (D12)
select pg_temp.act_as(pg_temp.u(2)::text);
update public.visits set status = 'visited', visited_on = current_date - 200
where id = (select id from ids where name = 'emily');
select is(
    (select last_visited_on from public.visit_overview(
        (select id from public.groups where name_en = 'Media Team')) where person_id = pg_temp.p(14)),
    current_date - 200, 'the overview gives the last visit');
select ok(
    (select last_visited_on is null and next_planned_on is null from public.visit_overview()
     where person_id = pg_temp.p(9)),
    'someone never visited has no dates');
select is(
    (select count(*)::int from public.visit_list(null, 'visited', 'home')
     where id = (select id from ids where name = 'emily')),
    1, 'visits filter by status and method');

-- Erasing a person on request (D17)
reset role;
select ok(
    exists (select 1 from audit.log where table_name = 'public.visits'
            and new_data ->> 'person_id' = pg_temp.p(13)::text),
    'visits are in the audit log');
set local role authenticated;
select pg_temp.act_as(pg_temp.u(9)::text);
select lives_ok($$select public.erase_person(pg_temp.p(13), 'Ngô Quốc Bảo')$$,
    'the System admin erases a person on request');
reset role;
select ok(
    not exists (select 1 from public.visits where id = (select id from ids where name = 'bao')),
    'their visits are gone');
select ok(
    not exists (select 1 from audit.log where table_name = 'public.visits'
                and pg_temp.p(13)::text in (old_data ->> 'person_id', new_data ->> 'person_id')),
    'and so are the audit rows of those visits');

select * from finish();
rollback;
