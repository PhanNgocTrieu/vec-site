-- Operation content (spec 3.3, decision 22): every position writes posts, ministries,
-- sermons and books (content.manage); a draft, scheduled or published state comes from
-- publish_at; the public (anon) reads nothing yet.
-- Accounts: staff …04 (Personnel), deacon …02.
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select lives_ok(
    $$insert into public.posts (id, kind, title_vi, body_vi)
      values ('66666666-0000-4000-8000-0000000000f1', 'announcement', 'Thông báo (giả)', 'Nội dung')$$,
    'Staff writes a post');
select is(
    (select created_by::text from public.posts where id = '66666666-0000-4000-8000-0000000000f1'),
    'aaaaaaaa-0000-4000-8000-000000000004', 'the author is recorded');
select throws_ok(
    $$update public.posts set created_by = 'aaaaaaaa-0000-4000-8000-000000000002'
       where id = '66666666-0000-4000-8000-0000000000f1'$$,
    '42501', null, 'nobody changes the author');
select lives_ok(
    $$insert into public.ministries (name_en, group_id, publish_at)
      select 'Fake worship ministry', id, now() + interval '3 days'
        from public.groups where name_en = 'Worship Team'$$,
    'Staff schedules a ministry for its department');
select lives_ok(
    $$insert into public.sermons (title_en, preacher, video_url)
      values ('Fake sermon', 'Fake preacher', 'https://example.com/v')$$,
    'Staff adds a sermon');
select throws_ok(
    $$insert into public.sermons (title_en, video_url) values ('Fake', 'javascript:alert(1)')$$,
    '23514', null, 'only https links');
select lives_ok(
    $$insert into public.books (title, author) values ('Fake book', 'Fake author')$$,
    'Staff adds a book');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$delete from public.posts where id = '66666666-0000-4000-8000-0000000000f1' returning id$$,
    'Core Team deletes a post');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.posts$$, '42501', null,
                 'the public site reads no content yet');

select * from finish();
rollback;
