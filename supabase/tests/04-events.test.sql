-- Events: the public site reads published public events; Staff read all; Head Unit /
-- Core Team manage. No registrations. Fake events: fake-data/seed/12-events.sql.
begin;
select plan(7);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role anon;
select set_eq($$select slug from public.events$$,
    array['fake-christmas-concert', 'fake-retreat', 'fake-easter-picnic'],
    'the public site reads published public events only');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from public.events), 4, 'Staff reads every event');
select throws_ok(
    $$insert into public.events (slug, title_en, starts_at) values ('fake-staff-event', 'Fake', now())$$,
    '42501', null, 'Staff does not add events');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.events (slug, title_en, starts_at, is_public, published_at)
      values ('fake-core-event', 'Fake core event', now() + interval '3 days', true, now())$$,
    'Core Team adds and publishes an event');
select isnt_empty(
    $$update public.events set location = 'Fake hall' where slug = 'fake-core-event' returning id$$,
    'Core Team edits it');
select isnt_empty(
    $$delete from public.events where slug = 'fake-core-event' returning id$$,
    'Core Team deletes it');
select hasnt_table('public', 'event_registrations', 'events have no registrations');

select * from finish();
rollback;
