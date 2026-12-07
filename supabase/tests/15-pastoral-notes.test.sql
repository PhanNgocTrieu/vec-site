-- 004-members T005: pastoral notes. Who reads, adds and edits notes; nobody deletes; the
-- audit trail has no text. Fake data: fake-data/seed/06-pastoral-notes.sql (3 notes: about
-- ...04 and ...11 in the Leader's group, about ...09 outside it).
begin;
select plan(24);

select has_table('public', 'pastoral_notes', 'pastoral_notes table exists');
select is(
    (select relrowsecurity from pg_class where oid = 'public.pastoral_notes'::regclass),
    true, 'RLS is on');

set local role anon;
select throws_ok('select * from public.pastoral_notes', '42501', null, 'anon cannot read notes');
reset role;

-- Pastoral Team and Deacons see every note -------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select is((select count(*)::int from public.pastoral_notes), 3, 'pastoral: sees every note');
select throws_ok(
    $$insert into public.pastoral_notes (person_id, body) values ('bbbbbbbb-0000-4000-8000-000000000013', '   ')$$,
    '23514', null, 'a note needs text');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select is((select count(*)::int from public.pastoral_notes), 3, 'deacon: sees every note');
reset role;

-- Leader: notes about people in their groups, edits only their own ---------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select set_eq(
    'select id from public.pastoral_notes',
    array['ffffffff-0000-4000-8000-000000000001', 'ffffffff-0000-4000-8000-000000000002']::uuid[],
    'leader: sees the notes about people in their group, by any author');
select lives_ok(
    $$insert into public.pastoral_notes (id, person_id, visited_on, body)
      values ('ffffffff-0000-4000-8000-000000000010', 'bbbbbbbb-0000-4000-8000-000000000007', '2026-12-06', 'Fake: new note')$$,
    'leader adds a note about a member of their group');
select is(
    (select author_id from public.pastoral_notes where id = 'ffffffff-0000-4000-8000-000000000010'),
    'aaaaaaaa-0000-4000-8000-000000000003'::uuid, 'the author is the signed-in user');
select throws_ok(
    $$insert into public.pastoral_notes (person_id, body) values ('bbbbbbbb-0000-4000-8000-000000000009', 'Fake: out of scope')$$,
    '42501', null, 'leader cannot add a note about someone outside their groups');
select throws_ok(
    $$insert into public.pastoral_notes (person_id, author_id, body)
      values ('bbbbbbbb-0000-4000-8000-000000000007', 'aaaaaaaa-0000-4000-8000-000000000001', 'Fake: as someone else')$$,
    '42501', null, 'nobody writes a note in someone else''s name');
update public.pastoral_notes set body = 'Fake: edited by the author' where id = 'ffffffff-0000-4000-8000-000000000002';
update public.pastoral_notes set body = 'Fake: edited by someone else' where id = 'ffffffff-0000-4000-8000-000000000001';
select throws_ok(
    $$update public.pastoral_notes set person_id = 'bbbbbbbb-0000-4000-8000-000000000004'
      where id = 'ffffffff-0000-4000-8000-000000000002'$$,
    '42501', null, 'a note cannot move to another person');
select throws_ok(
    $$delete from public.pastoral_notes where id = 'ffffffff-0000-4000-8000-000000000002'$$,
    '42501', null, 'nobody deletes a note');
reset role;
select is(
    (select body from public.pastoral_notes where id = 'ffffffff-0000-4000-8000-000000000002'),
    'Fake: edited by the author', 'the author edits their own note');
select is(
    (select body from public.pastoral_notes where id = 'ffffffff-0000-4000-8000-000000000001'),
    'Ghi chú giả: thăm gia đình, cầu nguyện chung.', 'nobody edits someone else''s note');

-- No access: Secretary, System admin, Treasurer (Leader with no person record), Media -------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select is((select count(*)::int from public.pastoral_notes), 0, 'secretary: sees no notes');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select is((select count(*)::int from public.pastoral_notes), 0, 'sysadmin: sees no notes');
select throws_ok(
    $$insert into public.pastoral_notes (person_id, body) values ('bbbbbbbb-0000-4000-8000-000000000004', 'Fake: sysadmin')$$,
    '42501', null, 'sysadmin cannot add notes');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select is((select count(*)::int from public.pastoral_notes), 0, 'treasurer: sees no notes');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select is((select count(*)::int from public.pastoral_notes), 0, 'media: sees no notes');
reset role;

-- Audit trail without the text -------------------------------------------------------------
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.pastoral_notes' and actor_id = 'aaaaaaaa-0000-4000-8000-000000000003'),
    2, 'audit: the leader''s new note and edit are logged');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.pastoral_notes' and (old_data ? 'body' or new_data ? 'body')),
    0, 'audit: no logged note carries its text');
select results_eq(
    $$select new_data ->> 'person_id', new_data ->> 'author_id', new_data ->> 'visited_on'
      from audit.log
      where table_name = 'public.pastoral_notes' and action = 'insert'
        and record_id = 'ffffffff-0000-4000-8000-000000000010'$$,
    $$values ('bbbbbbbb-0000-4000-8000-000000000007', 'aaaaaaaa-0000-4000-8000-000000000003', '2026-12-06')$$,
    'audit: who, about whom and when are kept');
select ok(
    pg_get_functiondef('audit.log_pastoral_note()'::regprocedure) ~ '- ''body''',
    'the audit trigger drops the body');

select * from finish();
rollback;
