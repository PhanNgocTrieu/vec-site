-- Personal information: my photo (spec-structure.md 3.7).
-- Accounts: pastoral …01 (Head Unit), staff …04, sysadmin …09.
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

-- The Storage API deletes rows with this setting on; the policies still decide which.
select set_config('storage.allow_delete_query', 'true', true);
set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select lives_ok(
    $$insert into storage.objects (bucket_id, name, owner_id)
      values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000004/11111111-1111-4111-8111-111111111111.jpg',
              'aaaaaaaa-0000-4000-8000-000000000004')$$,
    'I add a photo in my own folder');
select throws_ok(
    $$insert into storage.objects (bucket_id, name, owner_id)
      values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000001/22222222-2222-4222-8222-222222222222.jpg',
              'aaaaaaaa-0000-4000-8000-000000000004')$$,
    '42501', null, 'I cannot add a photo in someone else''s folder');
select lives_ok(
    $$update public.profiles
         set avatar_path = 'aaaaaaaa-0000-4000-8000-000000000004/11111111-1111-4111-8111-111111111111.jpg'
       where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$,
    'I set my own photo');
select throws_ok(
    $$update public.profiles
         set avatar_path = 'aaaaaaaa-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.jpg'
       where id = 'aaaaaaaa-0000-4000-8000-000000000004'$$,
    '23514', null, 'my photo must be in my own folder');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 1,
          'other admin users see the photo');
delete from storage.objects where bucket_id = 'avatars';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 1,
          'a Head Unit cannot delete someone else''s photo');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
delete from storage.objects where bucket_id = 'avatars';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0,
          'I delete my own photo');

reset role;
insert into storage.objects (bucket_id, name, owner_id)
values ('avatars', 'aaaaaaaa-0000-4000-8000-000000000004/33333333-3333-4333-8333-333333333333.jpg',
        'aaaaaaaa-0000-4000-8000-000000000004');
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
delete from storage.objects where bucket_id = 'avatars';
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0,
          'a user manager deletes the photos of a user they remove');

select pg_temp.act_as('00000000-0000-4000-8000-000000000000');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0,
          'someone without admin access sees no photo');

select * from finish();
rollback;
