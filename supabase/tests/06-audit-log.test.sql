-- 001-foundation T013: audit log written by triggers, append-only, readable with audit.view.
begin;
select plan(30);

select has_table('audit', 'log', 'audit.log exists');
select ok((select relrowsecurity from pg_class where oid = 'audit.log'::regclass), 'RLS is enabled on audit.log');

-- Start counting from here (the seed itself was logged with no actor).
create temporary table mark on commit drop as select coalesce(max(id), 0) as id from audit.log;
grant select on mark to authenticated;

-- A user manager (System admin; the Head Unit no longer manages users, 004 T019) changes a position
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
update public.profiles set position_code = 'leader' where id = 'aaaaaaaa-0000-4000-8000-000000000008';
reset role;
select is(
    (select row(actor_id, action, table_name, record_id)::text from audit.log order by id desc limit 1),
    row('aaaaaaaa-0000-4000-8000-000000000009'::uuid, 'update', 'public.profiles', 'aaaaaaaa-0000-4000-8000-000000000008')::text,
    'profile update logged with actor, action, table and record'
);
select is(
    (select old_data->>'position_code' || ' -> ' || (new_data->>'position_code') from audit.log order by id desc limit 1),
    'staff -> leader',
    'old and new values are recorded'
);

-- Assigning and removing responsibilities and titles
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
insert into public.user_responsibilities (user_id, responsibility_code) values ('aaaaaaaa-0000-4000-8000-000000000004', 'media');
reset role;
select is(
    (select action || ' ' || table_name || ' ' || record_id from audit.log order by id desc limit 1),
    'insert public.user_responsibilities aaaaaaaa-0000-4000-8000-000000000004:media',
    'responsibility assignment logged with composite key'
);
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
delete from public.user_titles where user_id = 'aaaaaaaa-0000-4000-8000-000000000003';
reset role;
select is(
    (select action || ' ' || (old_data is not null)::text || ' ' || (new_data is null)::text from audit.log order by id desc limit 1),
    'delete true true',
    'title removal logged with old data only'
);
select is(
    (select table_name from audit.log order by id desc limit 1),
    'public.user_titles',
    'title removal logged on user_titles'
);

-- Title list changes by the System admin
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
insert into public.titles (code, name_en, name_vi) values ('elder', 'Elder', 'Trưởng lão');
update public.titles set is_hidden = true where code = 'elder';
reset role;
select is(
    (select count(*)::int from audit.log where table_name = 'public.titles' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000009' and id > (select id from mark)),
    2,
    'title insert and hide are logged with the System admin as actor'
);

-- A user changing their own language
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
update public.profiles set locale = 'vi' where id = 'aaaaaaaa-0000-4000-8000-000000000004';
reset role;
select is(
    (select actor_id from audit.log order by id desc limit 1),
    'aaaaaaaa-0000-4000-8000-000000000004'::uuid,
    'self-service change logged with the user as actor'
);

-- No-op update is not logged
create temporary table before_noop on commit drop as select count(*) as n from audit.log;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
update public.profiles set locale = 'vi' where id = 'aaaaaaaa-0000-4000-8000-000000000004';
reset role;
select is((select count(*) from audit.log), (select n from before_noop), 'an update that changes nothing is not logged');

-- Changes by privileged code have no actor (no user id in the request)
set local request.jwt.claims = '{}';
update public.profiles set full_name = 'System Rename' where id = 'aaaaaaaa-0000-4000-8000-000000000007';
select ok((select actor_id is null from audit.log order by id desc limit 1), 'system change has no actor');

-- Append-only, even for the table owner
select throws_ok($$update audit.log set action = 'insert'$$, '42501', null, 'owner cannot update the log');
select throws_ok($$delete from audit.log$$, '42501', null, 'owner cannot delete from the log');
select throws_ok($$truncate audit.log$$, '42501', null, 'owner cannot truncate the log');

-- Who can read
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select ok((select count(*) from audit.log) > 0, 'pastoral team reads the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select ok((select count(*) from audit.log) > 0, 'deacon reads the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select ok((select count(*) from audit.log) > 0, 'system admin reads the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'leader cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'staff cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'treasurer cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'secretary cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'media cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000008", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'counter cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000010", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'multi cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'disabled deacon cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000012", "role": "authenticated"}';
select is_empty('select 1 from audit.log', 'invited cannot read the log');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok($$insert into audit.log (action, table_name, record_id) values ('insert', 'x', 'y')$$, '42501', null, 'nobody writes to the log through the API');
select throws_ok($$update audit.log set action = 'insert'$$, '42501', null, 'API user cannot update the log');
select throws_ok($$delete from audit.log$$, '42501', null, 'API user cannot delete from the log');
reset role;
set local role anon;
select throws_ok('select * from audit.log', '42501', null, 'anon cannot read the log');
reset role;

select * from finish();
rollback;
