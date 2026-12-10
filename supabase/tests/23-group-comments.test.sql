-- 004-members T025 (spec US12, plan D21): group comments. Readers and writers: the group's
-- lead and deputy, Core Team for the ministries reporting to them, Head Unit and Core Team
-- Leader, (v1.4, T029) the Secretary and the System admin. Authors edit their own; nobody
-- deletes; the audit log has no text.
-- Fake data (fake-data/seed): leader@ (…03) leads Hải Châu (dddd…01), deputy Hoàng Gia
-- Huy (…11, no account: the fake Treasurer is linked to him here). deacon@ (…02, An) is
-- Core Team; Media Team reports to him; he also leads Sơn Trà (dddd…02). Seeded comments:
-- 7c7c…01 (leader, Hải Châu), …02 (Core Team Leader, Hải Châu), …03 (deacon, Sơn Trà),
-- …04 (deacon, Media Team).
begin;
select plan(30);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create temporary table g on commit drop as
select (select id from public.groups where kind = 'ministry' and name_en = 'Media Team') as media,
       (select id from public.groups where kind = 'ministry' and name_en = 'Worship Team') as worship;
grant select on g to authenticated;

-- anon ---------------------------------------------------------------------------------------
set local role anon;
select throws_ok('select * from public.group_comments', '42501', null, 'anon cannot read comments');
reset role;

-- Lead (leader@) ----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select set_eq('select id::text from public.group_comments',
    $$values ('7c7c7c7c-0000-4000-8000-000000000001'), ('7c7c7c7c-0000-4000-8000-000000000002')$$,
    'a lead reads the comments of their group only');
select results_eq(
    $$select author_name, mine from public.group_comment_thread('dddddddd-0000-4000-8000-000000000001')$$,
    $$values ('Fake Leader', true), ('Fake Core Team Leader', false)$$,
    'the thread has author names, oldest first, and marks the reader''s own');
select lives_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000001', 'Lead comment')$$,
    'a lead comments on their group');
select throws_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000002', 'x')$$,
    '42501', null, 'not on another group');
select throws_ok(
    $$select * from public.group_comment_thread('dddddddd-0000-4000-8000-000000000002')$$,
    '42501', null, 'nor read its thread');
select throws_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000001', '   ')$$,
    '23514', null, 'an empty comment is refused');

-- Editing: own text only.
update public.group_comments set body = 'Edited by the lead' where id = '7c7c7c7c-0000-4000-8000-000000000001';
select is((select body from public.group_comments where id = '7c7c7c7c-0000-4000-8000-000000000001'),
    'Edited by the lead', 'the author edits their comment');
update public.group_comments set body = 'Hijack' where id = '7c7c7c7c-0000-4000-8000-000000000002';
select is((select body from public.group_comments where id = '7c7c7c7c-0000-4000-8000-000000000002'),
    'Fake comment: thank you for the update.', 'nobody edits someone else''s comment');
select throws_ok(
    $$update public.group_comments set group_id = 'dddddddd-0000-4000-8000-000000000002' where id = '7c7c7c7c-0000-4000-8000-000000000001'$$,
    '42501', null, 'a comment cannot move to another group');
select throws_ok(
    $$delete from public.group_comments where id = '7c7c7c7c-0000-4000-8000-000000000001'$$,
    '42501', null, 'nobody deletes a comment');

-- Deputy: the fake Treasurer linked to Huy for this test.
reset role;
update public.people set profile_id = 'aaaaaaaa-0000-4000-8000-000000000005'
where id = 'bbbbbbbb-0000-4000-8000-000000000011';
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select lives_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000001', 'Deputy comment')$$,
    'a deputy comments on their group');
select is((select count(*)::int from public.group_comments), 4,
    'and reads the whole thread of their group');

-- Core Team (deacon@): the ministries reporting to them (and Sơn Trà, which An leads).
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.group_comments (group_id, body) select media, 'Core Team comment' from g$$,
    'Core Team comments on a ministry reporting to them');
select throws_ok(
    $$insert into public.group_comments (group_id, body) select worship, 'x' from g$$,
    '42501', null, 'not on a ministry reporting to someone else');
select ok(public.can_comment_group('dddddddd-0000-4000-8000-000000000002'),
    'Core Team member who leads a small group comments on it as its lead');
select ok(not public.can_comment_group('dddddddd-0000-4000-8000-000000000001'),
    'but not on a small group they do not lead');
select is_empty(
    $$select 1 from public.group_comments where group_id = 'dddddddd-0000-4000-8000-000000000001'$$,
    'and does not see its comments');

-- Secretary and System admin (v1.4, D26): every group, like the Head Unit.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select is((select count(distinct group_id)::int from public.group_comments), 3,
    'the Secretary reads the comments of every group');
select lives_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000001', 'Secretary comment')$$,
    'and comments on any group');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select is((select count(distinct group_id)::int from public.group_comments), 3,
    'the System admin reads the comments of every group');
select lives_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000002', 'System admin comment')$$,
    'and comments on any group');

-- Media: not in any thread.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select is_empty('select 1 from public.group_comments', 'Media reads no comments');
select throws_ok(
    $$insert into public.group_comments (group_id, body) values ('dddddddd-0000-4000-8000-000000000001', 'x')$$,
    '42501', null, 'nor writes one');

-- Head Unit and Core Team Leader: every group.
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(distinct group_id)::int from public.group_comments), 3,
    'Head Unit reads the comments of every group');
select lives_ok(
    $$insert into public.group_comments (group_id, body) select worship, 'Head Unit comment' from g$$,
    'and comments on any group');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000013');
select ok(public.can_comment_group((select worship from g)), 'so does the Core Team Leader');

-- Archived group: the thread stays, closed.
reset role;
update public.group_members set ended_on = current_date
where group_id = (select worship from g) and ended_on is null;
update public.groups set archived_at = now() where id = (select worship from g);
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(
    $$insert into public.group_comments (group_id, body) select worship, 'x' from g$$,
    '42501', null, 'no new comment on an archived group');
select isnt_empty(
    $$select 1 from public.group_comments where group_id = (select worship from g)$$,
    'but its comments are kept');

-- Audit: who, when, which row; never the text.
reset role;
select ok(
    (select count(*) >= 5 from audit.log where table_name = 'public.group_comments')
    and not exists (select 1 from audit.log where table_name = 'public.group_comments'
                    and (old_data ? 'body' or new_data ? 'body')),
    'the audit log records comments and edits without the text');

select * from finish();
rollback;
