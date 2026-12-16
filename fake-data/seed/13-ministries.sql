-- Fake plans, tasks and visits for local development and tests (009 T003, plan section 6).
-- Invented content only. Never load into production: pnpm check:no-fake-data looks for the
-- ids below (77777777-0000-4000-8000-…).
--
-- Dates are relative to today (Vietnam time), so the data stays useful whenever the seed
-- runs. Accounts: fake-data/seed/01-users.sql; groups: 04-groups.sql.
--   * Worship Team (lead: secretary): "Fake Christmas service", running; tasks for media
--     (one in progress, one overdue), secretary (blocked, with a note), deacon; one done.
--   * Media Team (reports to deacon): two plans of the same person in charge on overlapping
--     dates (the calendar warns), and one finished plan in the past.
--   * Hai Chau (lead: leader): a picnic in two weeks.
--   * Visits: deacon plans for Son Tra and Media members (one visited 8 months ago, "not
--     visited for a long time"); leader plans for Hai Chau members (one overdue).

begin;

insert into public.ministry_plans (id, group_id, title, description, starts_on, ends_on, owner_id, status)
select v.id::uuid, g.id, v.title, v.description,
       public.attendance_today() + v.starts, public.attendance_today() + v.ends, v.owner::uuid, v.status
from (values
    ('77777777-0000-4000-8000-000000000001', 'Worship Team', 'Fake Christmas service',
     'Fake: carols, a short play and a meal after the service.', -3, 10,
     'aaaaaaaa-0000-4000-8000-000000000006', 'active'),
    ('77777777-0000-4000-8000-000000000002', 'Media Team', 'Fake livestream setup',
     null, 0, 6, 'aaaaaaaa-0000-4000-8000-000000000002', 'active'),
    ('77777777-0000-4000-8000-000000000003', 'Media Team', 'Fake Christmas photos',
     null, 2, 4, 'aaaaaaaa-0000-4000-8000-000000000002', 'active'),
    ('77777777-0000-4000-8000-000000000004', 'Media Team', 'Fake autumn video',
     null, -60, -50, 'aaaaaaaa-0000-4000-8000-000000000002', 'done'),
    ('77777777-0000-4000-8000-000000000005', 'Hai Chau group (fake)', 'Fake Hai Chau picnic',
     null, 14, 14, 'aaaaaaaa-0000-4000-8000-000000000003', 'active')
) v (id, group_name, title, description, starts, ends, owner, status)
join public.groups g on g.name_en = v.group_name;

insert into public.plan_activities (id, plan_id, title, due_on)
select v.id::uuid, v.plan::uuid, v.title, public.attendance_today() + v.due
from (values
    ('77777777-0000-4000-8000-000000000101', '77777777-0000-4000-8000-000000000001', 'Fake rehearsals', 5),
    ('77777777-0000-4000-8000-000000000102', '77777777-0000-4000-8000-000000000001', 'Fake decoration', 8),
    ('77777777-0000-4000-8000-000000000103', '77777777-0000-4000-8000-000000000001', 'Fake announcements', 2),
    ('77777777-0000-4000-8000-000000000104', '77777777-0000-4000-8000-000000000002', 'Fake equipment', 3),
    ('77777777-0000-4000-8000-000000000105', '77777777-0000-4000-8000-000000000005', 'Fake food', 12)
) v (id, plan, title, due);

-- plan_id is set from the activity by the trigger.
insert into public.plan_tasks (id, activity_id, title, description, due_on, status)
select v.id::uuid, v.activity::uuid, v.title, v.description, public.attendance_today() + v.due, v.status
from (values
    ('77777777-0000-4000-8000-000000000201', '77777777-0000-4000-8000-000000000103',
     'Fake slides for the service', null, 1, 'doing'),
    ('77777777-0000-4000-8000-000000000202', '77777777-0000-4000-8000-000000000103',
     'Fake posters', 'Fake: two sizes, Vietnamese and English.', -2, 'todo'),
    ('77777777-0000-4000-8000-000000000203', '77777777-0000-4000-8000-000000000101',
     'Fake song lyrics', null, 3, 'blocked'),
    ('77777777-0000-4000-8000-000000000204', '77777777-0000-4000-8000-000000000102',
     'Fake stage lights', null, 7, 'todo'),
    ('77777777-0000-4000-8000-000000000205', '77777777-0000-4000-8000-000000000101',
     'Fake choir list', null, -1, 'done'),
    ('77777777-0000-4000-8000-000000000206', '77777777-0000-4000-8000-000000000104',
     'Fake camera check', null, 2, 'todo'),
    ('77777777-0000-4000-8000-000000000207', '77777777-0000-4000-8000-000000000105',
     'Fake bring the drinks', null, 12, 'todo')
) v (id, activity, title, description, due, status);

insert into public.plan_task_assignees (task_id, profile_id) values
    ('77777777-0000-4000-8000-000000000201', 'aaaaaaaa-0000-4000-8000-000000000007'),
    ('77777777-0000-4000-8000-000000000202', 'aaaaaaaa-0000-4000-8000-000000000007'),
    ('77777777-0000-4000-8000-000000000203', 'aaaaaaaa-0000-4000-8000-000000000006'),
    ('77777777-0000-4000-8000-000000000204', 'aaaaaaaa-0000-4000-8000-000000000002'),
    ('77777777-0000-4000-8000-000000000205', 'aaaaaaaa-0000-4000-8000-000000000006'),
    ('77777777-0000-4000-8000-000000000206', 'aaaaaaaa-0000-4000-8000-000000000007'),
    ('77777777-0000-4000-8000-000000000207', 'aaaaaaaa-0000-4000-8000-000000000003');

insert into public.plan_task_notes (id, task_id, author_id, body) values
    ('77777777-0000-4000-8000-000000000301', '77777777-0000-4000-8000-000000000203',
     'aaaaaaaa-0000-4000-8000-000000000006', 'Fake: waiting for the English words of two songs.');

insert into public.visits (id, person_id, visitor_id, planned_on, method, status, visited_on, follow_up, created_by)
select v.id::uuid, v.person::uuid, v.visitor::uuid, public.attendance_today() + v.planned, v.method,
       v.status, public.attendance_today() + v.visited, v.follow_up, v.created_by::uuid
from (values
    ('77777777-0000-4000-8000-000000000401', 'bbbbbbbb-0000-4000-8000-000000000008',
     'aaaaaaaa-0000-4000-8000-000000000002', 2, 'home', 'to_visit', null::int, null,
     'aaaaaaaa-0000-4000-8000-000000000002'),
    ('77777777-0000-4000-8000-000000000402', 'bbbbbbbb-0000-4000-8000-000000000014',
     'aaaaaaaa-0000-4000-8000-000000000002', -240, 'phone', 'visited', -240,
     'Fake: asked about a small group near work.', 'aaaaaaaa-0000-4000-8000-000000000002'),
    ('77777777-0000-4000-8000-000000000403', 'bbbbbbbb-0000-4000-8000-000000000007',
     'aaaaaaaa-0000-4000-8000-000000000003', -1, 'church', 'to_visit', null, null,
     'aaaaaaaa-0000-4000-8000-000000000003'),
    ('77777777-0000-4000-8000-000000000404', 'bbbbbbbb-0000-4000-8000-000000000004',
     'aaaaaaaa-0000-4000-8000-000000000003', 4, 'home', 'waiting', null,
     'Fake: waiting for a day that suits her family.', 'aaaaaaaa-0000-4000-8000-000000000003'),
    ('77777777-0000-4000-8000-000000000405', 'bbbbbbbb-0000-4000-8000-000000000003',
     'aaaaaaaa-0000-4000-8000-000000000007', 6, 'phone', 'to_visit', null, null,
     'aaaaaaaa-0000-4000-8000-000000000001')
) v (id, person, visitor, planned, method, status, visited, follow_up, created_by);

commit;
