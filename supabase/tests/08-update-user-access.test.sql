-- 001-foundation T023: public.update_user_access() edits name, position, responsibilities and
-- titles in one transaction, for users.manage only, and keeps the last-manager rule.
-- Seed: pastoral …01 and sysadmin …09 manage users; leader …03 holds Small Group Leader;
-- deacon …02 has audit.view but not users.manage.
begin;
select plan(17);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- Without users.manage
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'X', 'leader', '{}', '{}')$$,
    '42501', null, 'a Deacon cannot edit users'
);
reset role;
set local role anon;
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'X', 'leader', '{}', '{}')$$,
    '42501', null, 'anon cannot call the function'
);
reset role;

-- As System admin: change everything about the Leader
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.update_user_access(
        'aaaaaaaa-0000-4000-8000-000000000003', '  Fake Leader Renamed ', 'deacon',
        '{media,offering_counter}',
        array(select id from public.titles where code in ('deacon', 'evangelist')))$$,
    'System admin edits a user'
);
reset role;
select is(
    (select full_name || '/' || position_code from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000003'),
    'Fake Leader Renamed/deacon', 'name is trimmed and position changed'
);
select results_eq(
    $$select responsibility_code from public.user_responsibilities
      where user_id = 'aaaaaaaa-0000-4000-8000-000000000003' order by 1$$,
    $$values ('media'), ('offering_counter')$$, 'responsibilities replaced'
);
select results_eq(
    $$select t.code from public.user_titles ut join public.titles t on t.id = ut.title_id
      where ut.user_id = 'aaaaaaaa-0000-4000-8000-000000000003' order by 1$$,
    $$values ('deacon'), ('evangelist')$$, 'titles replaced (Small Group Leader removed)'
);
select is(
    (select count(*)::int from audit.log
     where record_id like 'aaaaaaaa-0000-4000-8000-000000000003%'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000009' and occurred_at = now()),
    6, 'audit: 1 profile update, 2 responsibilities and 2 titles added, 1 title removed, all by the caller'
);

-- The same edit again changes nothing and logs nothing
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select public.update_user_access(
    'aaaaaaaa-0000-4000-8000-000000000003', 'Fake Leader Renamed', 'deacon',
    '{offering_counter,media}', array(select id from public.titles where code in ('evangelist', 'deacon')));
reset role;
select is(
    (select count(*)::int from audit.log
     where record_id like 'aaaaaaaa-0000-4000-8000-000000000003%' and actor_id is not null
       and occurred_at = now()),
    6, 'an unchanged edit writes no audit rows'
);

-- Invalid input
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', '   ', 'deacon', '{}', '{}')$$,
    '22023', null, 'an empty name is refused'
);
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'X', 'bishop', '{}', '{}')$$,
    '23503', null, 'an unknown position is refused'
);
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'X', 'deacon', '{pope}', '{}')$$,
    '23503', null, 'an unknown responsibility is refused'
);
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-0000000000ff', 'X', 'deacon', '{}', '{}')$$,
    'P0002', null, 'an unknown user is refused'
);
reset role;

-- Hidden titles: kept by holders, never newly assigned
update public.titles set is_hidden = true where code in ('deacon', 'ordained_pastor');
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'Fake Leader Renamed', 'deacon',
        '{}', array(select id from public.titles where code = 'deacon'))$$,
    'a hidden title the user already holds can be kept'
);
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000003', 'Fake Leader Renamed', 'deacon',
        '{}', array(select id from public.titles where code in ('deacon', 'ordained_pastor')))$$,
    '22023', null, 'a hidden title cannot be newly assigned'
);
reset role;

-- Last manager: the System admin hands over in one call, then cannot remove the last right
set constraints ensure_user_manager_remains immediate;
update public.profiles set status = 'disabled' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select throws_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000009', 'Fake System Admin', 'staff', '{}', '{}')$$,
    'VEC01', null, 'the last manager cannot remove their own System admin'
);
select lives_ok(
    $$select public.update_user_access('aaaaaaaa-0000-4000-8000-000000000009', 'Fake System Admin', 'pastoral_team', '{}', '{}')$$,
    'removing System admin while gaining Pastoral Team in the same call is allowed'
);
select is(public.has_permission('users.manage'), true, 'the caller still manages users');
reset role;

select * from finish();
rollback;
