-- Operation public pages (spec decisions 43-46): every position writes page blocks, the church
-- details and public events (content.manage); the church details are one row that is never
-- added or deleted; the public (anon) reads nothing yet.
-- Accounts: staff …04 (Personnel), deacon …02.
begin;
select plan(11);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select lives_ok(
    $$insert into public.page_blocks (id, page, title_en, body_en)
      values ('77777777-0000-4000-8000-0000000000a1', 'about', 'What we believe', 'Fake text')$$,
    'Staff adds a block to a page');
select throws_ok(
    $$insert into public.page_blocks (page, title_en) values ('blog', 'Fake')$$,
    '23514', null, 'only the four pages');
select throws_ok(
    $$insert into public.page_blocks (page) values ('home')$$,
    '23514', null, 'a block needs a title or a text');
select lives_ok(
    $$update public.church_info set address = 'Fake street 1', map_url = 'https://example.com/map'$$,
    'Staff changes the church details');
select throws_ok(
    $$update public.church_info set facebook_url = 'javascript:alert(1)'$$,
    '23514', null, 'only https links');
select throws_ok(
    $$insert into public.church_info (id) values (false)$$,
    '42501', null, 'the church details row is never added');
select lives_ok(
    $$insert into public.public_events (title_vi, starts_at, ends_at, featured)
      values ('Sự kiện (giả)', now() + interval '10 days', now() + interval '10 days 2 hours', true)$$,
    'Staff adds a public event');
select throws_ok(
    $$insert into public.public_events (title_en, starts_at, ends_at)
      values ('Fake', now() + interval '2 days', now() + interval '1 day')$$,
    '23514', null, 'an event cannot end before it starts');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$delete from public.page_blocks where id = '77777777-0000-4000-8000-0000000000a1' returning id$$,
    'Core Team deletes a block');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.public_events$$, '42501', null,
                 'the public site reads no events yet');
select throws_ok($$select count(*) from public.church_info$$, '42501', null,
                 'the public site reads no church details yet');

select * from finish();
rollback;
