-- 001-foundation T024: title_holder_counts() and move_title().
-- Seed: sysadmin …09 has titles.manage; pastoral …01 manages users but not titles.
-- Titles in order: senior_pastor 10, ordained_pastor 20, associate_pastor 30, ... (10 titles).
begin;
select plan(12);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.order_of(code text) returns int language sql as $$
    select sort_order from public.titles where titles.code = order_of.code;
$$;

-- Holder counts
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select is(
    (select holders from public.title_holder_counts() c join public.titles t on t.id = c.title_id
     where t.code = 'deacon'),
    2::bigint, 'two seeded people hold Deacon'
);
select is(
    (select holders from public.title_holder_counts() c join public.titles t on t.id = c.title_id
     where t.code = 'evangelist'),
    0::bigint, 'nobody holds Evangelist'
);
select is((select count(*) from public.title_holder_counts()), (select count(*) from public.titles), 'one row per title');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok('select * from public.title_holder_counts()', '42501', null,
    'without titles.manage the counts are refused');
reset role;
set local role anon;
select throws_ok('select * from public.title_holder_counts()', '42501', null, 'anon cannot call it');
reset role;

-- Moving
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.move_title((select id from public.titles where code = 'associate_pastor'), -1)$$,
    'move Associate Pastor up'
);
select is(pg_temp.order_of('associate_pastor') || ',' || pg_temp.order_of('ordained_pastor'), '20,30',
    'it swapped places with Ordained Pastor');
reset role;
select is(
    -- occurred_at defaults to now(), the start of this test's transaction: only its own rows.
    (select count(*)::int from audit.log where table_name = 'public.titles'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000009' and occurred_at = now()),
    2, 'only the two swapped titles are written (and logged)'
);
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.move_title((select id from public.titles where code = 'senior_pastor'), -1)$$,
    'moving the first title up does nothing'
);
select is(pg_temp.order_of('senior_pastor'), 10, 'still first');
select throws_ok(
    $$select public.move_title((select id from public.titles where code = 'deacon'), 2)$$,
    '22023', null, 'direction must be -1 or 1'
);

-- Without titles.manage
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(
    $$select public.move_title((select id from public.titles where code = 'deacon'), 1)$$,
    '42501', null, 'a user manager without titles.manage cannot reorder titles'
);
reset role;

select * from finish();
rollback;
