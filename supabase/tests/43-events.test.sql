-- 005-attendance-events T004 (plan D11–D13, D16): events and registrations.
-- Accounts: secretary …06 (events.manage_all), media …07 (events.manage_public), leader …03
-- (lead of Hai Chau dddd…01), system admin …09 (no event permission).
begin;
select plan(30);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_server() returns void language sql as $$
    select set_config('request.jwt.claims', '{"role": "service_role"}', true);
$$;
create function pg_temp.ev(s text) returns uuid language sql as $$
    select id from public.events where slug = s;
$$;
create function pg_temp.reg(slug text, name text, email text, phone text, guests int,
                            answers jsonb default '{}', sub uuid default gen_random_uuid())
returns text language sql as $$
    select status from public.register_for_event(pg_temp.ev(slug), 'public', sub, name, email, phone, guests, answers);
$$;

set local role authenticated;

-- Who manages what (D16)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select lives_ok(
    $$insert into public.events (slug, title_en, starts_at, is_public, published_at, registration_enabled, capacity, questions)
      values ('fake-concert', 'Fake concert', now() + interval '10 days', true, now(), true, 3,
              '[{"id": "diet", "labelEn": "Food needs", "labelVi": "Ăn uống", "required": true}]')$$,
    'Media adds a public event');
select throws_ok(
    $$insert into public.events (slug, title_en, starts_at) values ('fake-internal', 'Internal', now())$$,
    '42501', null, 'Media does not add internal events');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select lives_ok(
    $$insert into public.events (slug, title_en, starts_at, group_id, registration_enabled)
      values ('fake-group-night', 'Group night', now() + interval '3 days', 'dddddddd-0000-4000-8000-000000000001', true)$$,
    'a group lead adds an internal event of their group');
select throws_ok(
    $$insert into public.events (slug, title_en, starts_at, group_id) values ('fake-other', 'Other', now(), 'dddddddd-0000-4000-8000-000000000002')$$,
    '42501', null, 'but not for another group');
select throws_ok(
    $$insert into public.events (slug, title_en, starts_at, is_public) values ('fake-public-by-lead', 'Public', now(), true)$$,
    '42501', null, 'and not a public event');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok(
    $$insert into public.events (slug, title_en, starts_at, is_public, group_id) values ('fake-mixed', 'Mixed', now(), true, 'dddddddd-0000-4000-8000-000000000001')$$,
    '23514', null, 'a public event has no group');
select throws_ok(
    $$insert into public.events (slug, title_en, starts_at, questions) values ('fake-bad-q', 'Bad', now(), '[{"labelEn": "No id"}]')$$,
    '22023', null, 'each question needs an id');
select lives_ok(
    $$insert into public.events (slug, title_en, starts_at, is_public, published_at, registration_enabled, registration_deadline)
      values ('fake-closed', 'Closed', now() + interval '5 days', true, now(), true, now() - interval '1 hour');
      insert into public.events (slug, title_en, starts_at, is_public) values ('fake-draft', 'Draft', now() + interval '5 days', true)$$,
    'the Secretary adds any event');

-- The public site (anon) reads published public events only.
set local role anon;
select is(
    (select array_agg(slug order by slug) from public.events
     where slug in ('fake-concert', 'fake-group-night', 'fake-closed', 'fake-draft')),
    array['fake-closed', 'fake-concert'], 'anyone reads published public events, not drafts or internal ones');
set local role authenticated;

-- Registering through the server (D12, D13)
set local role service_role;
select pg_temp.as_server();
select is(pg_temp.reg('fake-concert', 'Fake Guest A', 'a@vision-fake.test', null, 1, '{"diet": "none"}'),
    'registered', 'a registration with one guest takes two seats');
select is(pg_temp.reg('fake-concert', 'Fake Guest B', 'b@vision-fake.test', null, 1, '{"diet": "none"}'),
    'waitlisted', 'when the seats run out, the waiting list');
select is(pg_temp.reg('fake-concert', 'Fake Guest C', null, '0900 000 301', 0, '{"diet": "none"}'),
    'registered', 'a smaller party still fits');
select is(pg_temp.reg('fake-concert', 'Fake Guest D', 'd@vision-fake.test', null, 0, '{"diet": "none"}'),
    'waitlisted', 'full: the next one waits too');
select is(pg_temp.reg('fake-concert', 'Someone', 'A@Vision-Fake.test', null, 0, '{"diet": "x"}'),
    'duplicate', 'the same email in other case is a duplicate');
select is(pg_temp.reg('fake-concert', 'Someone', null, '+84 900 000 301', 0, '{"diet": "x"}'),
    'duplicate', 'the same phone in another form is a duplicate');
select is(
    (select answers from public.event_registrations where email = 'a@vision-fake.test'),
    '{"diet": "none"}'::jsonb, 'only the event''s questions are kept');
select throws_ok(
    $$select pg_temp.reg('fake-concert', 'Fake Guest E', 'e@vision-fake.test', null, 0)$$,
    '22023', null, 'a required question must be answered');
select is(pg_temp.reg('fake-closed', 'Fake Guest F', 'f@vision-fake.test', null, 0),
    'closed', 'after the deadline the form is closed');
select is(pg_temp.reg('fake-draft', 'Fake Guest G', 'g@vision-fake.test', null, 0),
    'closed', 'an unpublished event takes no registrations');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select throws_ok(
    $$select pg_temp.reg('fake-concert', 'Fake Guest H', 'h@vision-fake.test', null, 0, '{"diet": "x"}')$$,
    '42501', null, 'signed-in users do not use the public path');
select lives_ok(
    $$select public.register_for_event(pg_temp.ev('fake-group-night'), 'admin', null, 'Lê Hoàng Long', null, '0900 000 302', 0, '{}')$$,
    'a group lead adds an attendee to their own event by hand');

-- The waiting list (D12)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select throws_ok(
    $$select public.promote_registration((select id from public.event_registrations where email = 'b@vision-fake.test'))$$,
    '55000', 'no_free_seats', 'no one moves up while the seats are taken');
select public.cancel_registration((select id from public.event_registrations where email = 'a@vision-fake.test'));
select throws_ok(
    $$select public.promote_registration((select id from public.event_registrations where email = 'd@vision-fake.test'))$$,
    '55000', 'not_first_on_waitlist', 'the first on the waiting list goes first');
select lives_ok(
    $$select public.promote_registration((select id from public.event_registrations where email = 'b@vision-fake.test'))$$,
    'a seat freed: the first waiting moves up');
select lives_ok(
    $$select public.mark_registration_attended((select id from public.event_registrations where email = 'b@vision-fake.test'), true)$$,
    'attendance at the event is marked');
select is(
    (select count(*)::int from public.event_registrations where event_id = pg_temp.ev('fake-group-night')),
    0, 'Media does not see registrations of a group''s internal event');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000009');
select is((select count(*)::int from public.event_registrations), 0, 'the System admin sees no registrations');

-- Deleting (plan 3.4)
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
delete from public.events where slug in ('fake-concert', 'fake-draft');
select is(
    (select array_agg(slug order by slug) from public.events where slug in ('fake-concert', 'fake-draft')),
    array['fake-concert'], 'an event with registrations is not deleted; one without is');

-- The public form's counter (D13)
set local role service_role;
select pg_temp.as_server();
select is(
    (select array_agg(public.event_registration_attempt(gen_random_uuid(), 'fake-source')) from generate_series(1, 11)),
    array['ok','ok','ok','ok','ok','ok','ok','ok','ok','ok','limited'],
    'ten sends an hour from one source, then limited');
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select throws_ok(
    $$select public.event_registration_attempt(gen_random_uuid(), 'x')$$,
    '42501', null, 'only server code counts attempts');

select * from finish();
rollback;
