-- 004-members T006: erase a person on request (spec US8, plan D11) and spike S3: the audit
-- log stays append-only for API roles even when they set the audit.erasing flag themselves.
-- Target: Ngô Quốc Bảo (...13, a past member of the Hải Châu group). The test gives them a
-- milestone, a board term and a pastoral note first, so every kind of related row is erased.
begin;
select plan(24);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- Related rows, each logged under its author. The record edit is written as the owner
-- (records change only through approved requests since plan D31).
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
update public.people set note = 'Fake: before erase' where id = 'bbbbbbbb-0000-4000-8000-000000000013';
set local role authenticated;
insert into public.board_terms (board_role_id, person_id, started_on)
    select id, 'bbbbbbbb-0000-4000-8000-000000000013', '2026-01-01'
    from public.board_roles where name_en = 'Deacon / Core Team';
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
-- Milestones are marked by the Head Unit and Core Team (plan D32).
insert into public.milestones (person_id, type_code, occurred_on, precision)
    values ('bbbbbbbb-0000-4000-8000-000000000013', 'believed', '2025-01-01', 'year');
insert into public.pastoral_notes (person_id, body)
    values ('bbbbbbbb-0000-4000-8000-000000000013', 'Fake: note before erase');
reset role;

select ok(
    (select count(*) from audit.log
     where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'
        or 'bbbbbbbb-0000-4000-8000-000000000013' in (old_data ->> 'person_id', new_data ->> 'person_id')) >= 6,
    'setup: the person has audit rows of every kind');

-- Spike S3: setting the flag from the API opens nothing ------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select set_config('audit.erasing', 'on', true);
select throws_ok(
    $$delete from audit.log where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'S3: an API user with the flag on still cannot delete audit rows');
select throws_ok(
    $$update audit.log set old_data = null where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'S3: nor change them');
select set_config('audit.erasing', 'off', true);
reset role;
select set_config('audit.erasing', 'on', true);
set local role service_role;
select throws_ok(
    $$delete from audit.log where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'S3: nor the service role');
reset role;
select set_config('audit.erasing', 'off', true);
select throws_ok(
    $$delete from audit.log where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'$$,
    '42501', null, 'without the flag even the owner cannot delete audit rows');
select throws_ok(
    $$update audit.log set old_data = null where id = (select min(id) from audit.log)$$,
    '42501', null, 'audit rows are never updated, flag or not');

-- Refusals: nothing is erased --------------------------------------------------------------
set local role anon;
select throws_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000013', 'Ngô Quốc Bảo')$$,
    '42501', null, 'anon cannot erase');
reset role;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000013', 'Ngô Quốc Bảo')$$,
    '42501', null, 'secretary (no members.erase) cannot erase');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select throws_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000013', 'Ngo Quoc Bao')$$,
    '22023', null, 'a name typed differently is refused');
select throws_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000001', 'Nguyễn Văn An')$$,
    '55000', null, 'a person linked to an admin account is refused');
select throws_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000098', 'Nobody')$$,
    'P0002', null, 'an unknown person is refused');
reset role;
select is(
    (select count(*)::int from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013'), 1,
    'after the refusals the person is still there');

-- System admin erases ----------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.erase_person('bbbbbbbb-0000-4000-8000-000000000013', '  Ngô  Quốc Bảo ')$$,
    'sysadmin erases after typing the name (extra spaces ignored)');
select is(current_setting('audit.erasing', true), 'off', 'the flag is off again afterwards');
select is(
    (select action from public.audit_log_entries(table_filter => 'public.people')
     where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'),
    'erase', 'the audit log page shows the erase');
reset role;

select is((select count(*)::int from public.people where id = 'bbbbbbbb-0000-4000-8000-000000000013'), 0, 'the person is gone');
select is((select count(*)::int from public.milestones where person_id = 'bbbbbbbb-0000-4000-8000-000000000013'), 0, 'their milestones are gone');
select is((select count(*)::int from public.group_members where person_id = 'bbbbbbbb-0000-4000-8000-000000000013'), 0, 'their group history is gone');
select is((select count(*)::int from public.board_terms where person_id = 'bbbbbbbb-0000-4000-8000-000000000013'), 0, 'their board terms are gone');
select is((select count(*)::int from public.pastoral_notes where person_id = 'bbbbbbbb-0000-4000-8000-000000000013'), 0, 'their pastoral notes are gone');
select results_eq(
    $$select action, actor_id, old_data, new_data from audit.log
      where record_id = 'bbbbbbbb-0000-4000-8000-000000000013'
         or 'bbbbbbbb-0000-4000-8000-000000000013' in (old_data ->> 'person_id', new_data ->> 'person_id')$$,
    $$values ('erase'::text, 'aaaaaaaa-0000-4000-8000-000000000009'::uuid, null::jsonb, null::jsonb)$$,
    'the audit log keeps one erase row, with no data');
select is(
    (select count(*)::int from audit.log
     where coalesce(old_data::text, '') || coalesce(new_data::text, '') ~ '(Ngô Quốc Bảo|0900000013|0900 000 013)'),
    0, 'no audit row still holds their name or phone');
select ok(
    exists (select 1 from audit.log
            where table_name = 'public.people' and record_id = 'bbbbbbbb-0000-4000-8000-000000000009'),
    'audit rows about other people are kept');
select ok(
    exists (select 1 from public.group_members where group_id = 'dddddddd-0000-4000-8000-000000000001'),
    'the group and its other members are kept');

select * from finish();
rollback;
