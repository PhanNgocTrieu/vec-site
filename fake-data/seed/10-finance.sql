-- Fake expense requests for local development and tests. Invented purposes and amounts
-- only. Never load into production: pnpm check:no-fake-data looks for the ids below.
-- Finance report files are not seeded: a report without its file would not open.
--
-- Fixed UUIDs: eeeeeeee-0000-4000-8000-0000000006NN.
-- Accounts (01-users.sql): deacon …02, leader …03, treasurer …05, media …07,
-- coreleader …13.
--
-- The rows are written as the expense request functions would (statuses), so the seed
-- opens the same transaction-local door those functions use.

begin;
select set_config('finance.internal', 'on', true);

-- One in every state ---------------------------------------------------------------------------
insert into public.expense_requests
    (id, requested_by, group_id, purpose, amount_estimate, status, reviewed_by, reviewed_at,
     reject_reason, paid_amount, paid_on, paid_by, paid_at, created_at) values
    ('eeeeeeee-0000-4000-8000-000000000601', 'aaaaaaaa-0000-4000-8000-000000000003',
        'dddddddd-0000-4000-8000-000000000001', 'Guitar strings for the small group (fake)', 450000,
        'pending', null, null, null, null, null, null, null, '2026-12-08 20:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000602', 'aaaaaaaa-0000-4000-8000-000000000007',
        (select id from public.groups where kind = 'ministry' and name_en = 'Media Team'),
        'Projector lamp (fake)', 2500000, 'approved', 'aaaaaaaa-0000-4000-8000-000000000002',
        '2026-12-05 09:00+07', null, null, null, null, null, '2026-12-04 15:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000603', 'aaaaaaaa-0000-4000-8000-000000000003',
        'dddddddd-0000-4000-8000-000000000001', 'New sofa for the meeting room (fake)', 6500000,
        'rejected', 'aaaaaaaa-0000-4000-8000-000000000013', '2026-11-20 09:00+07',
        'Chưa cần lúc này; mượn ghế của Hội Thánh trước.', null, null, null, null, '2026-11-18 19:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000604', 'aaaaaaaa-0000-4000-8000-000000000002',
        (select id from public.groups where kind = 'ministry' and name_en = 'Worship Team'),
        'Microphone stands (fake)', 1300000, 'paid', 'aaaaaaaa-0000-4000-8000-000000000013',
        '2026-12-03 10:00+07', null, 1200000, '2026-12-09',
        'aaaaaaaa-0000-4000-8000-000000000005', '2026-12-09 10:00+07', '2026-12-02 18:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000605', 'aaaaaaaa-0000-4000-8000-000000000007', null,
        'Extra HDMI cables (fake)', 300000, 'cancelled', null, null, null, null, null, null, null,
        '2026-12-01 11:00+07');

select set_config('finance.internal', 'off', true);
commit;
