-- 005-attendance-events T005 (plan D15, S1): registration details are erased 90 days after
-- the event; counts stay; the audit loses the same fields; pg_cron runs it daily.
begin;
select plan(8);

insert into public.events (slug, title_en, starts_at, is_public, published_at, registration_enabled)
values ('fake-old', 'Old event', now() - interval '100 days', true, now() - interval '120 days', true),
       ('fake-recent', 'Recent event', now() - interval '30 days', true, now() - interval '60 days', true);
insert into public.event_registrations (event_id, full_name, email, phone, guests, answers, status, source, attended_at)
select e.id, 'Fake Old Guest', 'old@vision-fake.test', '0900 000 401', 2, '{"diet": "none"}', 'registered', 'public', now()
from public.events e where e.slug = 'fake-old';
insert into public.event_registrations (event_id, full_name, email, status, source)
select e.id, 'Fake Recent Guest', 'recent@vision-fake.test', 'registered', 'public'
from public.events e where e.slug = 'fake-recent';
update public.event_registrations set phone = '0900 000 402' where email = 'old@vision-fake.test';

-- Two: this one and the seeded fake-easter-picnic registration (fake-data/seed/12-events.sql).
select is(public.purge_event_registrations(), 2, 'registrations past 90 days are purged');

select is(
    (select row(full_name, email, phone, answers)::text from public.event_registrations r
     join public.events e on e.id = r.event_id where e.slug = 'fake-old'),
    '(,,,{})', 'its name, email, phone and answers are gone');
select is(
    (select row(status, guests, attended_at is not null, purged_at is not null)::text
     from public.event_registrations r join public.events e on e.id = r.event_id where e.slug = 'fake-old'),
    '(registered,2,t,t)', 'status, guests and attended stay for the numbers');
select is(
    (select full_name from public.event_registrations where email = 'recent@vision-fake.test'),
    'Fake Recent Guest', 'a recent event is left alone');
select is(
    (select count(*)::int from audit.log l
     join public.event_registrations r on l.record_id = r.id::text
     join public.events e on e.id = r.event_id
     where l.table_name = 'public.event_registrations' and e.slug = 'fake-old'
       and (l.old_data ?| array['full_name', 'email', 'phone', 'answers']
            or l.new_data ?| array['full_name', 'email', 'phone', 'answers'])),
    0, 'no audit row of it keeps the personal fields');
select ok(
    (select count(*) >= 3 from audit.log l
     join public.event_registrations r on l.record_id = r.id::text
     join public.events e on e.id = r.event_id
     where l.table_name = 'public.event_registrations' and e.slug = 'fake-old'),
    'the audit rows themselves stay');
select is(public.purge_event_registrations(), 0, 'running again changes nothing');

select is(
    (select schedule from cron.job where jobname = 'purge-event-registrations'),
    '17 19 * * *', 'pg_cron runs it every day');

select * from finish();
rollback;
