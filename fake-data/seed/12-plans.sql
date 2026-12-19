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

insert into public.plan_tasks (id, plan_id, title, description, deadline, pic_id, status, notes, sort_order) values
    ('99999999-0000-4000-8000-000000000301', '99999999-0000-4000-8000-000000000201',
     'Rehearsals (fake)', 'Choir and band practise together.', date '2026-12-20', 'aaaaaaaa-0000-4000-8000-000000000002', 'todo',
     'Need to decide the rehearsal days with the choir.', 10),
    ('99999999-0000-4000-8000-000000000302', '99999999-0000-4000-8000-000000000201',
     'Book the hall (fake)', null, date '2026-12-10', 'aaaaaaaa-0000-4000-8000-000000000004', 'in_progress', null, 20),
    ('99999999-0000-4000-8000-000000000303', '99999999-0000-4000-8000-000000000202',
     'Find the venue (fake)', null, date '2026-02-01', 'aaaaaaaa-0000-4000-8000-000000000002', 'done', null, 10);

insert into public.plan_subtasks (id, task_id, title, assignee_id, done, sort_order) values
    ('99999999-0000-4000-8000-000000000401', '99999999-0000-4000-8000-000000000301',
     'Choose the songs (fake)', 'bbbbbbbb-0000-4000-8000-000000000002', true, 10),
    ('99999999-0000-4000-8000-000000000402', '99999999-0000-4000-8000-000000000301',
     'First rehearsal (fake)', null, false, 20),
    ('99999999-0000-4000-8000-000000000403', '99999999-0000-4000-8000-000000000301',
     'Dress rehearsal (fake)', null, false, 30);
