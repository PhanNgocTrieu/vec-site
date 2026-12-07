-- 004-members T004: org chart. Boards, roles, terms, automatic members from groups and
-- from another board, who reads and writes what. Fake data: fake-data/seed/05-org-chart.sql
-- (terms) and 04-groups.sql (group leads and deputies).
begin;
select plan(39);

-- Structure --------------------------------------------------------------------------------
select has_table('public', 'boards', 'boards table exists');
select has_table('public', 'board_roles', 'board_roles table exists');
select has_table('public', 'board_terms', 'board_terms table exists');
select is(
    (select count(*)::int from pg_class
     where oid in ('public.boards'::regclass, 'public.board_roles'::regclass,
                   'public.board_terms'::regclass)
       and relrowsecurity),
    3, 'RLS is on for all three tables');
select results_eq(
    $$select name_en, include_group_leads, include_group_deputies,
          (select i.name_en from public.boards i where i.id = b.include_board_id)
      from public.boards b order by sort_order$$,
    $$values ('Leadership Board'::text, true, false, null::text),
             ('Extended Staff Board'::text, false, true, 'Leadership Board'::text)$$,
    'two starting boards: leads in the Leadership Board, deputies and the Leadership Board in the Extended Staff Board');
select set_eq(
    'select name_vi from public.board_roles',
    array['Mục sư quản nhiệm', 'Chấp sự'],
    'Leadership Board roles: Senior Pastor and Deacon');
select ok(
    pg_get_function_result('public.org_chart()'::regprocedure) !~ '(phone|email|address|birth)',
    'org_chart() returns no contact details');

-- anon -------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.org_chart()', '42501', null, 'anon cannot read the org chart');
select throws_ok('select * from public.boards', '42501', null, 'anon cannot read boards');
reset role;

-- Any admin with org_chart.view reads the chart, not the tables -----------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select is((select count(*)::int from public.org_chart()), 9, 'media: reads the org chart (4 + 5 entries)');
select is((select count(*)::int from public.boards), 0, 'media: reads no boards directly');
select is((select count(*)::int from public.board_terms), 0, 'media: reads no terms directly');
select throws_ok(
    'select * from public.org_chart_entries(true)', '42501', null,
    'media: the internal helper is not callable');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select is((select count(*)::int from public.org_chart()), 9, 'treasurer: reads the org chart');
select is((select count(*)::int from public.people), 0, 'treasurer: still reads no people');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select throws_ok(
    'select * from public.org_chart()', '42501', null,
    'staff with no responsibility has no org_chart.view');
reset role;

-- What the chart shows (as pastoral) ---------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select results_eq(
    $$select full_name from public.org_chart() where board_name_en = 'Leadership Board'$$,
    array['Đặng Đức Đạt', 'Nguyễn Văn An', 'Trần Thị Bích', 'Lê Hoàng Long'],
    'Leadership Board: pastor, deacons, then group leads; each person once');
select is(
    (select roles from public.org_chart()
     where board_name_en = 'Leadership Board' and full_name = 'Nguyễn Văn An'),
    '[{"kind": "role", "name_en": "Deacon", "name_vi": "Chấp sự", "started_on": "2024-01-01"},
      {"kind": "group_lead", "name_en": "Son Tra group (fake)", "name_vi": "Nhóm Sơn Trà (giả)", "started_on": "2024-09-01"}]'::jsonb,
    'a deacon who leads a group shows once with both roles, the group named');
select is(
    (select roles -> 0 ->> 'name_vi' from public.org_chart()
     where board_name_en = 'Leadership Board' and full_name = 'Trần Thị Bích'
       and jsonb_array_length(roles) = 2),
    'Chấp sự', 'ministry leads count too (Worship Team)');
select set_eq(
    $$select full_name from public.org_chart() where board_name_en = 'Extended Staff Board'$$,
    array['Đặng Đức Đạt', 'Nguyễn Văn An', 'Trần Thị Bích', 'Lê Hoàng Long', 'Hoàng Gia Huy'],
    'Extended Staff Board: everyone in the Leadership Board plus group deputies');
select is(
    (select roles from public.org_chart()
     where board_name_en = 'Extended Staff Board' and full_name = 'Hoàng Gia Huy'),
    '[{"kind": "group_deputy", "name_en": "Hai Chau group (fake)", "name_vi": "Nhóm Hải Châu (giả)", "started_on": "2025-06-01"}]'::jsonb,
    'a deputy is shown with their group');
select is(
    (select count(*)::int from public.org_chart() where full_name = 'Nguyễn Văn Bình'), 0,
    'an ended term is not in the current chart');
select is(
    (select count(*)::int from public.org_chart_history(
        (select distinct board_id from public.org_chart() where board_name_en = 'Leadership Board'))),
    7, 'history: 4 terms and 3 group leads');
select results_eq(
    $$select kind, name_en, ended_on from public.org_chart_history(
        (select distinct board_id from public.org_chart() where board_name_en = 'Leadership Board'))
      where full_name = 'Nguyễn Văn Bình'$$,
    $$values ('role'::text, 'Deacon'::text, '2023-12-31'::date)$$,
    'history keeps the ended term');
reset role;

-- Changing a group lead changes the chart; the history follows the group ----------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select public.change_group_role(
    'dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000003', 'member', '2026-12-06');
select is(
    (select count(*)::int from public.org_chart()
     where board_name_en = 'Leadership Board' and full_name = 'Lê Hoàng Long'),
    0, 'a lead who becomes a member leaves the chart');
select results_eq(
    $$select kind, ended_on from public.org_chart_history(
        (select id from public.boards where name_en = 'Leadership Board'))
      where full_name = 'Lê Hoàng Long'$$,
    $$values ('group_lead'::text, '2026-12-06'::date)$$,
    'and stays in the history with the end date');

-- Secretary manages boards, roles and terms (org_chart.manage) --------------------------------
select is((select count(*)::int from public.boards), 2, 'secretary: reads boards directly');
select lives_ok(
    $$insert into public.board_terms (board_role_id, person_id, started_on)
      select r.id, 'bbbbbbbb-0000-4000-8000-000000000007', '2026-12-01'
      from public.board_roles r where r.name_en = 'Deacon'$$,
    'secretary adds a deacon term');
select is(
    (select count(*)::int from public.org_chart() where full_name = 'John Smith'), 2,
    'the new deacon shows in both boards');
select throws_ok(
    $$insert into public.board_terms (board_role_id, person_id)
      select r.id, 'bbbbbbbb-0000-4000-8000-000000000007'
      from public.board_roles r where r.name_en = 'Deacon'$$,
    '23505', null, 'one current term per person and role');
select lives_ok(
    $$update public.board_terms set ended_on = '2026-12-05'
      where person_id = 'bbbbbbbb-0000-4000-8000-000000000007'$$,
    'secretary ends the term');
select is(
    (select count(*)::int from public.org_chart() where full_name = 'John Smith'), 0,
    'an ended term leaves the chart');
select throws_ok(
    $$delete from public.board_terms where person_id = 'bbbbbbbb-0000-4000-8000-000000000007'$$,
    '42501', null, 'nobody deletes terms (history stays)');
select lives_ok(
    $$insert into public.boards (id, name_vi, sort_order)
      values ('eeeeeeee-0000-4000-8000-000000000001', 'Ban Mới (giả)', 30)$$,
    'secretary adds a board');
select throws_ok(
    $$update public.boards set include_board_id = (select id from public.boards where name_en = 'Extended Staff Board')
      where name_en = 'Leadership Board'$$,
    '23514', null, 'a cycle of included boards is refused');
select throws_ok(
    $$update public.boards set include_board_id = id where id = 'eeeeeeee-0000-4000-8000-000000000001'$$,
    '23514', null, 'a board cannot include itself');
reset role;

-- Viewers cannot write ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select throws_ok(
    $$insert into public.board_terms (board_role_id, person_id)
      values ('eeeeeeee-0000-4000-8000-000000000099', 'bbbbbbbb-0000-4000-8000-000000000004')$$,
    '42501', null, 'deacon (org_chart.view only) cannot add terms');
reset role;

-- Audit trail ----------------------------------------------------------------------------
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.board_terms' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
    2, 'audit: the term added and ended under the secretary');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.boards' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
    1, 'audit: the new board is logged');

select * from finish();
rollback;
