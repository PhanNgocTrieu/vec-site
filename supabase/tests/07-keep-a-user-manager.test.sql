-- 001-foundation T014: the last active user manager cannot be removed or disabled.
-- Seed managers: pastoral (…01, by position) and sysadmin (…09, by System admin responsibility).
-- The check is deferred to commit; tests force it with SET CONSTRAINTS ... IMMEDIATE.
begin;
select plan(13);

select is(public.active_user_manager_count(), 2::bigint, 'two active user managers in the seed');

-- While another manager remains, a manager can be disabled
set constraints ensure_user_manager_remains immediate;
select lives_ok(
    $$update public.profiles set status = 'disabled', disabled_at = now()
      where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
    'disabling one manager is allowed while another remains'
);
select is(public.active_user_manager_count(), 1::bigint, 'one manager left');

-- Now sysadmin is the last one
select throws_ok(
    $$delete from public.user_responsibilities
      where user_id = 'aaaaaaaa-0000-4000-8000-000000000009' and responsibility_code = 'system_admin'$$,
    'VEC01', null, 'cannot remove System admin from the last manager'
);
select throws_ok(
    $$update public.profiles set status = 'disabled' where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'VEC01', null, 'cannot disable the last manager'
);
select throws_ok(
    $$delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'VEC01', null, 'cannot delete the last manager''s account'
);
select lives_ok(
    $$update public.profiles set position_code = 'leader' where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'changing the last manager''s position is fine when the right comes from a responsibility'
);
select lives_ok(
    $$update public.profiles set full_name = 'Still Fine' where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$,
    'unrelated edits are not blocked'
);

-- The same rule applies through the API: the last manager cannot disable themselves
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select throws_ok(
    $$update public.profiles set status = 'disabled' where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$,
    'VEC01', null, 'the last manager cannot disable themselves through the API'
);
reset role;

-- Hand-over in one transaction: add the new manager, then remove the old one; check at the end
set constraints ensure_user_manager_remains deferred;
insert into public.user_responsibilities (user_id, responsibility_code)
    values ('aaaaaaaa-0000-4000-8000-000000000003', 'system_admin');
delete from public.user_responsibilities
    where user_id = 'aaaaaaaa-0000-4000-8000-000000000009' and responsibility_code = 'system_admin';
select lives_ok(
    'set constraints ensure_user_manager_remains immediate',
    'hand-over to another user passes the end-of-transaction check'
);
select is(public.active_user_manager_count(), 1::bigint, 'the new manager is the only one');

-- With no manager at all (fresh database before bootstrap), other edits still work
alter table public.profiles disable trigger ensure_user_manager_remains;
alter table public.user_responsibilities disable trigger ensure_user_manager_remains;
delete from public.user_responsibilities where responsibility_code = 'system_admin';
alter table public.profiles enable trigger ensure_user_manager_remains;
alter table public.user_responsibilities enable trigger ensure_user_manager_remains;
select is(public.active_user_manager_count(), 0::bigint, 'no manager left (simulated)');
select lives_ok(
    $$update public.profiles set locale = 'vi' where id = 'aaaaaaaa-0000-4000-8000-000000000007'$$,
    'edits that do not remove a manager work even with no manager'
);

select * from finish();
rollback;
