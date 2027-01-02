-- Fake plans, tasks and subtasks for local development and tests. Invented names only. Never
-- load into production: pnpm check:no-fake-data looks for the plan ids below
-- (99999999-0000-4000-8000-0000000002NN).
--
--   * Christmas programme: 1-25 December 2026, two tasks (one with subtasks, one without).
--   * Church retreat: 13-14 March 2026.
--   * Worship night: one evening in the year, object Worship Team.
--   * Easter picnic: one day in April 2026.
-- PIC accounts: deacon …02 and staff …04 (fake-data/fixtures/users.ts); member: …b…02.

insert into public.plans (id, title, description, address, object, category_id, pic_id,
    starts_at, ends_at) values
    ('99999999-0000-4000-8000-000000000201',
     'Christmas programme (fake)', 'Preparing and holding Christmas together.',
     'Fake hall, Da Nang', 'Whole church',
     (select id from public.plan_categories where name_en = 'Fellowship'),
     'aaaaaaaa-0000-4000-8000-000000000002',
     timestamptz '2026-12-01 09:00+07', timestamptz '2026-12-25 21:00+07'),
    ('99999999-0000-4000-8000-000000000202',
     'Church retreat (fake)', 'Two days away together.',
     'Fake retreat centre', 'Whole church',
     (select id from public.plan_categories where name_en = 'Training'),
     null,
     timestamptz '2026-03-13 08:00+07', timestamptz '2026-03-14 17:00+07'),
    ('99999999-0000-4000-8000-000000000203',
     'Worship team night (fake)', null,
     'Fake church room', 'Worship Team',
     (select id from public.plan_categories where name_en = 'Worship'),
     'aaaaaaaa-0000-4000-8000-000000000004',
     timestamptz '2026-06-20 19:30+07', timestamptz '2026-06-20 21:30+07'),
    ('99999999-0000-4000-8000-000000000204',
     'Easter picnic (fake)', null,
     'Fake park', 'Families',
     (select id from public.plan_categories where name_en = 'Outreach'),
     null,
     timestamptz '2026-04-05 08:00+07', timestamptz '2026-04-05 16:00+07');

-- The PIC of a task is a member; one linked to an account works on the task.
insert into public.plan_tasks (id, plan_id, title, deadline, pic_person_id, status, notes, sort_order)
select v.id::uuid, v.plan_id::uuid, v.title, v.deadline::date, p.id, v.status, v.notes, v.sort_order
from (values
    ('99999999-0000-4000-8000-000000000301', '99999999-0000-4000-8000-000000000201',
     'Rehearsals (fake)', '2026-12-20', 'aaaaaaaa-0000-4000-8000-000000000002', 'todo',
     'Need to decide the rehearsal days with the choir.', 10),
    ('99999999-0000-4000-8000-000000000302', '99999999-0000-4000-8000-000000000201',
     'Book the hall (fake)', '2026-12-10', 'aaaaaaaa-0000-4000-8000-000000000003', 'in_progress', null, 20),
    ('99999999-0000-4000-8000-000000000303', '99999999-0000-4000-8000-000000000202',
     'Find the venue (fake)', '2026-02-01', 'aaaaaaaa-0000-4000-8000-000000000002', 'done', null, 10)
) as v (id, plan_id, title, deadline, account_id, status, notes, sort_order)
left join public.people p on p.profile_id = v.account_id::uuid;

insert into public.plan_subtasks (id, task_id, title, assignee_id, status, sort_order) values
    ('99999999-0000-4000-8000-000000000401', '99999999-0000-4000-8000-000000000301',
     'Choose the songs (fake)', 'bbbbbbbb-0000-4000-8000-000000000002', 'done', 10),
    ('99999999-0000-4000-8000-000000000402', '99999999-0000-4000-8000-000000000301',
     'First rehearsal (fake)', null, 'in_progress', 20),
    ('99999999-0000-4000-8000-000000000403', '99999999-0000-4000-8000-000000000301',
     'Dress rehearsal (fake)', null, 'todo', 30);

-- Situation, goal and program frame (all invented). The retreat runs over two days; the
-- Easter picnic keeps no frame, to show the empty list.
update public.plans set
    situation = 'Many young people (fake) feel tired after the year and meet only on Sundays.',
    goal = 'Rest together, pray together, and leave with one step of faith each (fake).'
where id = '99999999-0000-4000-8000-000000000202';

insert into public.plan_frames (id, plan_id, title) values
    ('ffffffff-0000-4000-8000-000000000001', '99999999-0000-4000-8000-000000000202', 'Day 1'),
    ('ffffffff-0000-4000-8000-000000000002', '99999999-0000-4000-8000-000000000202', 'Day 2'),
    ('ffffffff-0000-4000-8000-000000000003', '99999999-0000-4000-8000-000000000203', 'Day 1');

-- The PIC of a row is a department or a leader (fake-data/seed/05-leaders.sql).
insert into public.plan_program_items
    (plan_id, frame_id, start_time, end_time, title, details, pic_group_id, pic_person_id, note)
select v.plan_id::uuid, v.frame_id::uuid, v.start_time::time, v.end_time::time, v.title, v.details,
       g.id, v.person_id::uuid, v.note
from (values
    (1, '99999999-0000-4000-8000-000000000202', 'ffffffff-0000-4000-8000-000000000001', '08:00', '08:30', 'Ice breaker (fake)',
     'Name game in circles of eight, then a team quiz.', null, 'bbbbbbbb-0000-4000-8000-000000000003', 'Bring a ball.'),
    (2, '99999999-0000-4000-8000-000000000202', 'ffffffff-0000-4000-8000-000000000001', '08:30', '09:15', 'Worship (fake)',
     'Four songs, then a short prayer.', 'Worship Team', null, null),
    (3, '99999999-0000-4000-8000-000000000202', 'ffffffff-0000-4000-8000-000000000001', '09:15', '10:00', 'Bible sharing (fake)',
     'John 15:1-8 in small groups.', null, null, null),
    (4, '99999999-0000-4000-8000-000000000202', 'ffffffff-0000-4000-8000-000000000002', '09:00', null, 'Bible quiz (fake)',
     null, null, null, 'Prizes from the youth fund (fake).'),
    (5, '99999999-0000-4000-8000-000000000203', 'ffffffff-0000-4000-8000-000000000003', '19:30', '20:30', 'Worship (fake)',
     'Full band.', null, 'bbbbbbbb-0000-4000-8000-000000000002', null)
) as v (n, plan_id, frame_id, start_time, end_time, title, details, group_name, person_id, note)
left join public.groups g on g.name_en = v.group_name and g.kind = 'ministry'
order by v.n;

-- Statuses last: a program that is done takes no more changes.
update public.plans set status = 'in_progress' where id = '99999999-0000-4000-8000-000000000201';
update public.plans set status = 'done' where id = '99999999-0000-4000-8000-000000000202';
