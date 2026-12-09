-- 001-foundation T012: RLS on profiles, user_responsibilities, user_titles, titles.
-- Every fake account (fake-data/seed) is checked: what it may read and write, and what is blocked.
begin;
select plan(65);

set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.user_responsibilities', '42501', null, 'anon cannot read user responsibilities');
select throws_ok('select * from public.user_titles', '42501', null, 'anon cannot read user titles');
select throws_ok('select * from public.titles', '42501', null, 'anon cannot read titles');
select throws_ok($$update public.profiles set full_name = 'x'$$, '42501', null, 'anon cannot update profiles');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000002", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000002'::uuid)$$, 'deacon: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000002'$$, 'deacon: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000003", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000003'::uuid)$$, 'leader: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000003'$$, 'leader: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000004'::uuid)$$, 'staff: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000004'$$, 'staff: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000005", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000005'::uuid)$$, 'treasurer: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000005'$$, 'treasurer: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000006", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000006'::uuid)$$, 'secretary: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000006'$$, 'secretary: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000007", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000007'::uuid)$$, 'media: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000007'$$, 'media: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000008", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000008'::uuid)$$, 'counter: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000008'$$, 'counter: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000010", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000010'::uuid)$$, 'multi: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000010'$$, 'multi: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000011'::uuid)$$, 'disabled: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000011'$$, 'disabled: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000012", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000012'::uuid)$$, 'invited: reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000012'$$, 'invited: reads only own responsibilities');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
select is((select count(*)::int from public.user_titles), 2, 'staff reads own two titles');
select is((select count(*)::int from public.titles), 10, 'staff reads all titles');
select is((select count(*)::int from public.positions), 5, 'staff reads positions');
select lives_ok($$update public.profiles set full_name = 'Renamed Staff', locale = 'vi' where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$, 'staff changes own name and language');
select throws_ok($$update public.profiles set position_code = 'pastoral_team' where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$, '42501', null, 'staff cannot promote self');
select throws_ok($$update public.profiles set status = 'disabled' where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$, '42501', null, 'staff cannot change own status');
select throws_ok($$update public.profiles set invited_by = null where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$, '42501', null, 'staff cannot change other own fields');
select throws_ok($$update public.profiles set email = 'other@vision-fake.test' where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$, '42501', null, 'staff cannot change own email');
select throws_ok($$insert into public.user_responsibilities (user_id, responsibility_code) values ('aaaaaaaa-0000-4000-8000-000000000004', 'system_admin')$$, '42501', null, 'staff cannot give self a responsibility');
select throws_ok($$insert into public.user_titles (user_id, title_id) select 'aaaaaaaa-0000-4000-8000-000000000004', id from public.titles where code = 'senior_pastor'$$, '42501', null, 'staff cannot give self a title');
select throws_ok($$insert into public.profiles (id, full_name, email, position_code) values ('aaaaaaaa-0000-4000-8000-000000000004', 'x', 'x@vision-fake.test', 'staff')$$, '42501', null, 'staff cannot create profiles');
select throws_ok($$insert into public.titles (code, name_en, name_vi) values ('boss', 'Boss', 'Sếp')$$, '42501', null, 'staff cannot add titles');
reset role;
select is((select full_name || '/' || locale from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000004'), 'Renamed Staff/vi', 'own name and language were saved');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000004", "role": "authenticated"}';
update public.profiles set full_name = 'Hacked' where id = 'aaaaaaaa-0000-4000-8000-000000000003';
update public.titles set name_en = 'Hacked' where code = 'deacon';
delete from public.user_titles where user_id = 'aaaaaaaa-0000-4000-8000-000000000003';
reset role;
select is((select full_name from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000003'), 'Fake Leader', 'staff update of another profile changes nothing');
select is((select name_en from public.titles where code = 'deacon'), 'Deacon', 'staff update of a title changes nothing');
select is((select count(*)::int from public.user_titles where user_id = 'aaaaaaaa-0000-4000-8000-000000000003'), 1, 'staff cannot remove another user''s title');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000011", "role": "authenticated"}';
select throws_ok($$update public.profiles set status = 'active' where id = 'aaaaaaaa-0000-4000-8000-000000000011'$$, '42501', null, 'disabled user cannot re-enable self');
reset role;

-- The Head Unit (pastoral) no longer manages users (004 T019, spec 001 v0.4).
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000001", "role": "authenticated"}';
select results_eq('select id from public.profiles', $$values ('aaaaaaaa-0000-4000-8000-000000000001'::uuid)$$, 'pastoral (Head Unit) reads only own profile');
select is_empty($$select 1 from public.user_responsibilities where user_id <> 'aaaaaaaa-0000-4000-8000-000000000001'$$, 'pastoral (Head Unit) reads only own responsibilities');
select throws_ok($$insert into public.user_responsibilities (user_id, responsibility_code) values ('aaaaaaaa-0000-4000-8000-000000000004', 'media')$$, '42501', null, 'pastoral (Head Unit) cannot assign a responsibility');
select throws_ok($$insert into public.user_titles (user_id, title_id) select 'aaaaaaaa-0000-4000-8000-000000000007', id from public.titles where code = 'evangelist'$$, '42501', null, 'pastoral (Head Unit) cannot assign a title');
select throws_ok($$insert into public.titles (code, name_en, name_vi) values ('boss', 'Boss', 'Sếp')$$, '42501', null, 'pastoral cannot add titles (no titles.manage)');
update public.profiles set position_code = 'deacon' where id = 'aaaaaaaa-0000-4000-8000-000000000003';
reset role;
select is((select position_code from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000003'), 'leader', 'pastoral (Head Unit) cannot change another user''s position');

-- A user manager: the System admin responsibility.
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select is((select count(*)::int from public.profiles), 13, 'sysadmin reads all profiles');
select is((select count(*)::int from public.user_responsibilities), 7, 'sysadmin reads all responsibilities');
select lives_ok($$update public.profiles set position_code = 'deacon' where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$, 'sysadmin changes another user''s position');
select lives_ok($$insert into public.user_responsibilities (user_id, responsibility_code) values ('aaaaaaaa-0000-4000-8000-000000000004', 'media')$$, 'sysadmin assigns a responsibility');
select lives_ok($$delete from public.user_responsibilities where user_id = 'aaaaaaaa-0000-4000-8000-000000000004' and responsibility_code = 'media'$$, 'sysadmin removes a responsibility');
select lives_ok($$insert into public.user_titles (user_id, title_id) select 'aaaaaaaa-0000-4000-8000-000000000007', id from public.titles where code = 'evangelist'$$, 'sysadmin assigns a title');
select lives_ok($$update public.profiles set status = 'disabled', disabled_at = now() where id = 'aaaaaaaa-0000-4000-8000-000000000008'$$, 'sysadmin disables a user');
select lives_ok($$update public.profiles set full_name = 'Sysadmin Renamed', position_code = 'pastoral_team' where id = 'aaaaaaaa-0000-4000-8000-000000000009'$$, 'a user manager may edit own profile fully');
select throws_ok($$update public.profiles set email = 'new@vision-fake.test' where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$, '42501', null, 'not even a user manager changes email through the API');
select throws_ok($$delete from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000012'$$, '42501', null, 'profiles cannot be deleted through the API');
reset role;
select is((select position_code from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000003'), 'deacon', 'position change was saved');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000012'), 1, 'the profile is still there');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-4000-8000-000000000009", "role": "authenticated"}';
select lives_ok($$insert into public.titles (code, name_en, name_vi, sort_order) values ('elder', 'Elder', 'Trưởng lão', 110)$$, 'sysadmin adds a title');
select lives_ok($$update public.titles set name_vi = 'Trưởng lão (thử)', is_hidden = true where code = 'elder'$$, 'sysadmin renames and hides a title');
select lives_ok($$delete from public.titles where code = 'elder'$$, 'sysadmin deletes an unassigned title');
select throws_ok($$delete from public.titles where code = 'senior_pastor'$$, '23503', null, 'sysadmin cannot delete an assigned title');
select is((select count(*)::int from public.profiles), 13, 'sysadmin reads all profiles, the new Core Team Leader included');
reset role;

select * from finish();
rollback;
