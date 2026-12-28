-- Announcement images on the Schedule (spec decision 79): every admin sees them; who fills
-- in the schedule adds and deletes them.
-- Accounts: deacon …02 (sermons.manage), leader …03 and staff …04 (sermons.view only).
begin;
select plan(13);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.schedule_announcements (sunday, file_path)
      values ('2045-01-01', 'f1f1f1f1-0000-4000-8000-000000000001.jpg')$$,
    'Core Team adds an image to a Sunday');
select is(
    (select created_by from public.schedule_announcements where sunday = '2045-01-01'),
    'aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'who added it is recorded');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, file_path)
      values ('2045-01-02', 'f1f1f1f1-0000-4000-8000-000000000002.jpg')$$,
    '23514', null, 'only Sundays');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, file_path)
      values ('2045-01-01', 'f1f1f1f1-0000-4000-8000-000000000003.pdf')$$,
    '23514', null, 'only JPEG images');
select throws_ok(
    $$update public.schedule_announcements set sunday = '2045-01-08' where sunday = '2045-01-01'$$,
    '42501', null, 'an image is never edited');
select lives_ok(
    $$insert into storage.objects (bucket_id, name)
      values ('announcements', 'f1f1f1f1-0000-4000-8000-000000000001.jpg')$$,
    'Core Team uploads the image');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select count(*)::int from public.schedule_announcements where sunday = '2045-01-01'),
    1, 'Staff see it');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'announcements'
        and name = 'f1f1f1f1-0000-4000-8000-000000000001.jpg'),
    1, 'and its file');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, file_path)
      values ('2045-01-01', 'f1f1f1f1-0000-4000-8000-000000000004.jpg')$$,
    '42501', null, 'Staff cannot add');
select throws_ok(
    $$insert into storage.objects (bucket_id, name)
      values ('announcements', 'f1f1f1f1-0000-4000-8000-000000000004.jpg')$$,
    '42501', null, 'nor upload');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is_empty(
    $$delete from public.schedule_announcements where sunday = '2045-01-01' returning id$$,
    'a Leader cannot delete');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$delete from public.schedule_announcements where sunday = '2045-01-01' returning id$$,
    'Core Team deletes it');
reset role;
select is(
    (select count(*)::int from audit.log where table_name = 'public.schedule_announcements'
        and coalesce(new_data, old_data) ->> 'file_path' = 'f1f1f1f1-0000-4000-8000-000000000001.jpg'),
    2, 'adding and deleting are in the audit log');

select * from finish();
rollback;
