-- 001-foundation T025: audit_log_entries(), audit_log_actors(), audit_log_tables().
-- audit.view: pastoral …01, deacon …02, sysadmin …09. Not: leader …03, treasurer …05.
-- Rows written in this transaction have occurred_at = now(); the filters below use that so
-- rows left by other tests or e2e runs do not count.
begin;
select plan(16);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- Three changes by the System admin: rename the Leader, give them Media, add a title.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
update public.profiles set full_name = 'Fake Leader Audited' where id = 'aaaaaaaa-0000-4000-8000-000000000003';
insert into public.user_responsibilities (user_id, responsibility_code)
    values ('aaaaaaaa-0000-4000-8000-000000000003', 'media');
insert into public.titles (code, name_en, name_vi) values ('audit_test', 'Audit Test', 'Thử nhật ký');

-- A Deacon reads them, newest first
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select results_eq(
    $$select action || ' ' || table_name from public.audit_log_entries(date_from => now())$$,
    $$values ('insert public.titles'), ('insert public.user_responsibilities'), ('update public.profiles')$$,
    'a Deacon sees the three changes, newest first'
);
select is(
    (select actor_name from public.audit_log_entries(date_from => now()) limit 1),
    'Fake System Admin', 'the actor''s name is given'
);
select is(
    (select user_name from public.audit_log_entries(date_from => now(), table_filter => 'public.user_responsibilities')),
    'Fake Leader Audited', 'an assignment row names the person it is about'
);
select is(
    (select old_data ->> 'full_name' || ' → ' || (new_data ->> 'full_name')
     from public.audit_log_entries(date_from => now(), table_filter => 'public.profiles')),
    'Fake Leader → Fake Leader Audited', 'before and after are given'
);

-- Filters
select is(
    (select count(*)::int from public.audit_log_entries(date_from => now(), action_name => 'update')),
    1, 'by action'
);
select is(
    (select count(*)::int from public.audit_log_entries(date_from => now(), table_filter => 'public.titles')),
    1, 'by table'
);
select is(
    (select count(*)::int from public.audit_log_entries(
        date_from => now(), actor => 'aaaaaaaa-0000-4000-8000-000000000001')),
    0, 'by actor (Pastoral Team did nothing here)'
);
select is(
    (select count(*)::int from public.audit_log_entries(date_from => now() + interval '1 second')),
    0, 'date_from excludes earlier rows'
);
select is(
    (select count(*)::int from public.audit_log_entries(date_from => now(), date_to => now())),
    0, 'date_to is exclusive'
);

-- Paging
select is(
    (select count(*)::int from public.audit_log_entries(date_from => now(), page_size => 2)),
    2, 'page size'
);
select is(
    (select count(*)::int from public.audit_log_entries(
        date_from => now(),
        before_id => (select min(id) from public.audit_log_entries(date_from => now(), page_size => 2)))),
    1, 'the next page continues after the last id'
);

-- Filter choices
select ok(
    exists (select 1 from public.audit_log_actors() where actor_name = 'Fake System Admin'),
    'actors list the System admin'
);
select ok(
    (select array_agg(table_name) from public.audit_log_tables())
        @> array['public.profiles', 'public.titles', 'public.user_responsibilities'],
    'tables list the logged tables'
);

-- Without audit.view
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select throws_ok('select * from public.audit_log_entries()', '42501', null, 'a Treasurer cannot read the log');
select throws_ok('select * from public.audit_log_actors()', '42501', null, 'nor the actor list');
reset role;
set local role anon;
select throws_ok('select * from public.audit_log_tables()', '42501', null, 'anon cannot call the functions');
reset role;

select * from finish();
rollback;
