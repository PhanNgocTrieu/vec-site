-- 004-members T032 (spec v1.5 US6, plan D28): org_chart_blocks and the System admin block
-- of org_chart_graph(). Fake data: fake-data/seed/09-org-chart-blocks.sql; the fake
-- System admin account is the only active system_admin.
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

select ok(
    (select relrowsecurity from pg_class where oid = 'public.org_chart_blocks'::regclass),
    'RLS is on');
select set_eq(
    'select code from public.org_chart_blocks',
    array['head_unit', 'core_team', 'departments', 'cell_groups', 'assembly', 'system_admin'],
    'six fixed blocks');

set local role anon;
select throws_ok('select * from public.org_chart_blocks', '42501', null, 'anon cannot read blocks');
reset role;

-- Media (org_chart.view) reads, cannot edit.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is((select count(*)::int from public.org_chart_blocks), 6, 'media reads every block');
update public.org_chart_blocks set description_en = 'Media' where code = 'assembly';
reset role;
select isnt(
    (select description_en from public.org_chart_blocks where code = 'assembly'), 'Media',
    'media''s update changes nothing');

-- No org_chart.view (staff without responsibility): nothing.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is_empty('select 1 from public.org_chart_blocks', 'without org_chart.view: no block');

-- The Secretary (org_chart.manage) edits a description, not the code; no adding or removing.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select lives_ok(
    $$update public.org_chart_blocks set description_vi = 'Mô tả giả mới' where code = 'assembly'$$,
    'secretary edits a description');
select throws_ok(
    $$update public.org_chart_blocks set code = 'other' where code = 'assembly'$$,
    '42501', null, 'the code cannot change');
select throws_ok(
    $$insert into public.org_chart_blocks (code, sort_order) values ('head_unit', 1)$$,
    '42501', null, 'no block is added through the API');
select throws_ok(
    $$delete from public.org_chart_blocks where code = 'assembly'$$,
    '42501', null, 'no block is removed through the API');
reset role;
select is(
    (select description_vi from public.org_chart_blocks where code = 'assembly'), 'Mô tả giả mới',
    'the edit is saved');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.org_chart_blocks' and record_id = 'assembly'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006' and action = 'update'),
    1, 'audit: the Secretary''s edit is logged');

-- The drawn chart lists active System admins by name only.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is(
    public.org_chart_graph() -> 'system_admins', '["Fake System Admin"]'::jsonb,
    'org_chart_graph(): the System admin block');
reset role;

select * from finish();
rollback;
