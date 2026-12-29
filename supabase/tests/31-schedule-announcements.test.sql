-- The Schedule's announcement cards and logistics by month (spec decisions 79, 80): every
-- admin sees them; who fills in the schedule writes them.
-- Accounts: deacon …02 (sermons.manage), leader …03 and staff …04 (sermons.view only).
begin;
select plan(25);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
-- Core Team ------------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.schedule_announcements (sunday, title) values ('2045-01-01', 'Fake picnic')$$,
    'Core Team adds a card with only a title');
select lives_ok(
    $$insert into public.schedule_announcements (sunday, title, time_text, location, content, file_path)
      values ('2045-01-01', 'Fake camp', 'Sat, 19:00', 'Fake hall', 'Fake details', 'f1f1f1f1-0000-4000-8000-000000000001.jpg')$$,
    'or with a time, a place, a content and an image');
select is(
    (select created_by from public.schedule_announcements where title = 'Fake camp'),
    'aaaaaaaa-0000-4000-8000-000000000002'::uuid, 'who added it is recorded');
select throws_ok(
    $$insert into public.schedule_announcements (sunday) values ('2045-01-01')$$,
    '23502', null, 'the title is required');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, title) values ('2045-01-01', '  ')$$,
    '23514', null, 'and is not blank');
select isnt_empty(
    $$update public.schedule_announcements set content = 'Fake new details' where title = 'Fake camp' returning id$$,
    'Core Team changes the content');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, title, content) values ('2045-01-01', 'Fake', repeat('x', 5001))$$,
    '23514', null, 'which is at most 5000 characters');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, title) values ('2045-01-02', 'Fake')$$,
    '23514', null, 'only Sundays');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, title, file_path)
      values ('2045-01-01', 'Fake', 'f1f1f1f1-0000-4000-8000-000000000003.pdf')$$,
    '23514', null, 'only JPEG images');
select isnt_empty(
    $$update public.schedule_announcements set sunday = '2045-01-08' where title = 'Fake camp' returning id$$,
    'Core Team moves a card to another Sunday');
select lives_ok(
    $$insert into storage.objects (bucket_id, name)
      values ('announcements', 'f1f1f1f1-0000-4000-8000-000000000001.jpg')$$,
    'and uploads its image');
select lives_ok(
    $$insert into public.schedule_logistics (month, group_id) values ('2045-01-01', 'dddddddd-0000-4000-8000-000000000001')$$,
    'Core Team chooses the cell group in charge of logistics in a month');
select throws_ok(
    $$insert into public.schedule_logistics (month, group_id) values ('2045-02-05', 'dddddddd-0000-4000-8000-000000000001')$$,
    '23514', null, 'a month is its first day');
select throws_ok(
    $$delete from public.schedule_logistics where month = '2045-01-01'$$,
    '42501', null, 'a month is emptied, not deleted');

-- Staff and Leader -----------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select count(*)::int from public.schedule_announcements where sunday between '2045-01-01' and '2045-01-08'),
    2, 'Staff see the cards');
select is(
    (select count(*)::int from storage.objects where bucket_id = 'announcements'
        and name = 'f1f1f1f1-0000-4000-8000-000000000001.jpg'),
    1, 'and the image');
select is((select group_id from public.schedule_logistics where month = '2045-01-01'),
    'dddddddd-0000-4000-8000-000000000001'::uuid, 'and the group in charge of logistics');
select throws_ok(
    $$insert into public.schedule_announcements (sunday, title) values ('2045-01-01', 'Fake')$$,
    '42501', null, 'Staff cannot add a card');
select is_empty(
    $$update public.schedule_announcements set title = 'Changed' where title = 'Fake camp' returning id$$,
    'nor change one');
select throws_ok(
    $$insert into storage.objects (bucket_id, name)
      values ('announcements', 'f1f1f1f1-0000-4000-8000-000000000004.jpg')$$,
    '42501', null, 'nor upload an image');
select is_empty(
    $$update public.schedule_logistics set group_id = null where month = '2045-01-01' returning month$$,
    'nor change logistics');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is_empty(
    $$delete from public.schedule_announcements where title = 'Fake camp' returning id$$,
    'a Leader cannot delete a card');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$delete from public.schedule_announcements where title = 'Fake camp' returning id$$,
    'Core Team deletes it');
reset role;
select is(
    (select count(*)::int from audit.log where table_name = 'public.schedule_announcements'
        and coalesce(new_data, old_data) ->> 'title' = 'Fake camp'),
    4, 'adding, moving, changing and deleting are in the audit log');
select is(
    (select count(*)::int from audit.log where table_name = 'public.schedule_logistics'
        and new_data ->> 'month' = '2045-01-01'),
    1, 'so is logistics');

select * from finish();
rollback;
