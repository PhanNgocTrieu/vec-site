-- 004-members T020 (spec v1.2 US6, plan D16, D22): reporting lines and org_chart_graph(),
-- the data behind the drawn chart. Fake data: fake-data/seed/05-org-chart.sql (Core Team,
-- reporting lines) and 04-groups.sql (group leads and deputies).
begin;
select plan(21);

create function pg_temp.act_as(account uuid) returns void language sql as $$
    select set_config('role', 'authenticated', true),
        set_config('request.jwt.claims',
            json_build_object('sub', account, 'role', 'authenticated')::text, true);
$$;

-- Structure --------------------------------------------------------------------------------
select has_column('public', 'groups', 'reports_to_person_id', 'groups have a reporting line');
select has_column('public', 'board_terms', 'reports_to_person_id', 'terms have a reporting line');
select results_eq(
    $$select r.name_en, b.name_en from public.board_terms t
      join public.board_roles r on r.id = t.board_role_id
      join public.boards b on b.id = r.board_id
      where t.person_id = 'bbbbbbbb-0000-4000-8000-000000000015'$$,
    $$values ('Deacon / Core Team'::text, 'Core Team'::text)$$,
    'existing deacon terms (an ended one here) moved to the Core Team with the role');

-- Who may read it ---------------------------------------------------------------------------
set local role anon;
select throws_ok('select public.org_chart_graph()', '42501', null, 'anon cannot read the chart');
reset role;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select throws_ok(
    'select public.org_chart_graph()', '42501', null,
    'staff with no responsibility has no org_chart.view');
reset role;

-- What Media reads (org_chart.view only) ---------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
create temp table graph on commit drop as select public.org_chart_graph() as g;
reset role;

select results_eq(
    $$select b ->> 'name_en' from graph, jsonb_array_elements(g -> 'boards') b$$,
    array['Head Unit', 'Core Team'],
    'management boards in order; the Staff Team is drawn as the groups');
select results_eq(
    $$select p ->> 'full_name', p ->> 'reports_to'
      from graph, jsonb_array_elements(g -> 'boards') b, jsonb_array_elements(b -> 'people') p
      where b ->> 'name_en' = 'Core Team'$$,
    $$values ('Võ Văn Dũng'::text, 'bbbbbbbb-0000-4000-8000-000000000009'::text),
             ('Nguyễn Văn An', 'bbbbbbbb-0000-4000-8000-000000000006'),
             ('Trần Thị Bích', 'bbbbbbbb-0000-4000-8000-000000000006')$$,
    'Core Team: leader first, reporting to the Senior Pastor; deacons report to the leader');
select is(
    (select count(*)::int
     from graph, jsonb_array_elements(g -> 'boards') b, jsonb_array_elements(b -> 'people') p
     where p ->> 'full_name' = 'Nguyễn Văn Bình'),
    0, 'an ended term is not drawn');
select is(
    (select jsonb_array_length(g -> 'groups') from graph), 7,
    'every active group: five ministries, two small groups');
select results_eq(
    $$select gr ->> 'name_en', gr -> 'leads', gr -> 'deputies', gr ->> 'reports_to'
      from graph, jsonb_array_elements(g -> 'groups') gr
      where gr ->> 'kind' = 'small_group'$$,
    $$values ('Hai Chau group (fake)'::text, '["Lê Hoàng Long"]'::jsonb, '["Hoàng Gia Huy"]'::jsonb,
              'bbbbbbbb-0000-4000-8000-000000000006'::text),
             ('Son Tra group (fake)', '["Nguyễn Văn An"]', '[]', 'bbbbbbbb-0000-4000-8000-000000000006')$$,
    'small groups with their lead, deputies and reporting line');
select is(
    (select gr ->> 'reports_to' from graph, jsonb_array_elements(g -> 'groups') gr
     where gr ->> 'name_en' = 'Media Team'),
    'bbbbbbbb-0000-4000-8000-000000000001', 'Media Team reports to a deacon');
select is(
    (select (g ->> 'assembly')::int from graph),
    (select count(*)::int from public.people where activity = 'active'),
    'the assembly is the number of active people');
select is((select (g ->> 'assembly')::int from graph), 13, 'fake data: 13 active people');
select ok(
    (select g::text !~ '(@|0900|phone|email|address|birth)' from graph),
    'no contact details in the chart');

-- Changes show on the next read -------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select lives_ok(
    $$update public.groups set reports_to_person_id = 'bbbbbbbb-0000-4000-8000-000000000002'
      where name_en = 'Media Team'$$,
    'secretary changes the reporting line of a group');
select is(
    (select gr ->> 'reports_to' from jsonb_array_elements(public.org_chart_graph() -> 'groups') gr
     where gr ->> 'name_en' = 'Media Team'),
    'bbbbbbbb-0000-4000-8000-000000000002', 'the chart follows');
select throws_ok(
    $$update public.board_terms set reports_to_person_id = person_id
      where person_id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
    '23514', null, 'nobody reports to themselves');
select lives_ok(
    $$update public.groups set archived_at = now()
      where name_en = 'Translation Team'$$,
    'secretary archives an empty group');
select is(
    (select count(*)::int from jsonb_array_elements(public.org_chart_graph() -> 'groups') gr
     where gr ->> 'name_en' = 'Translation Team'),
    0, 'an archived group is not drawn');
reset role;

-- Viewers cannot set reporting lines ---------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
update public.groups set reports_to_person_id = null where name_en = 'Worship Team';
reset role;
select isnt(
    (select reports_to_person_id from public.groups where name_en = 'Worship Team'),
    null, 'media cannot change a reporting line (RLS: no row updated)');

-- Audit ----------------------------------------------------------------------------------
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.groups' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'
       and new_data ->> 'reports_to_person_id' = 'bbbbbbbb-0000-4000-8000-000000000002'),
    1, 'audit: the reporting line change is logged');

select * from finish();
rollback;
