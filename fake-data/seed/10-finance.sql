-- Fake finance data for local development and tests (006 T006, plan section 6). Invented
-- names and amounts only. Never load into production: pnpm check:no-fake-data looks for
-- the ids below.
--
-- Fixed UUIDs, all eeeeeeee-0000-4000-8000-…:
--   funds 0000000001NN, money accounts 0000000002NN, categories 0000000003NN,
--   transactions 0000000004NN, offering counts 0000000005NN, expense requests 0000000006NN.
-- November 2026 is closed; December 2026 is open. Accounts (01-users.sql): deacon …02,
-- leader …03, treasurer …05, media …07, counter …08, multi …10 (second counter),
-- coreleader …13. Donors are fake people from 03-members.sql.
--
-- The rows are written as they would be by the finance functions (statuses, transfers,
-- voids, links), so the seed opens the same transaction-local door those functions use.

begin;
select set_config('finance.internal', 'on', true);

insert into public.funds (id, name_en, name_vi, description_en, description_vi, receives_offerings, sort_order) values
    ('eeeeeeee-0000-4000-8000-000000000101', 'General fund (fake)', 'Quỹ tự trị (giả)',
        'Day-to-day church costs.', 'Chi phí sinh hoạt của Hội Thánh.', true, 1),
    ('eeeeeeee-0000-4000-8000-000000000102', 'Missions fund (fake)', 'Quỹ truyền giáo (giả)',
        null, null, false, 2),
    ('eeeeeeee-0000-4000-8000-000000000103', 'Building fund (fake)', 'Quỹ xây dựng (giả)',
        null, null, false, 3);

-- Only the last four digits of a bank account are ever stored (plan D11).
insert into public.money_accounts (id, kind, name, bank_name, account_last4, sort_order) values
    ('eeeeeeee-0000-4000-8000-000000000201', 'cash', 'Cash box (fake)', null, null, 1),
    ('eeeeeeee-0000-4000-8000-000000000202', 'bank', 'Main account (fake)', 'Fake Bank', '0001', 2),
    ('eeeeeeee-0000-4000-8000-000000000203', 'bank', 'Reserve account (fake)', 'Fake Bank', '0002', 3);

insert into public.finance_categories (id, direction, name_en, name_vi, sort_order) values
    ('eeeeeeee-0000-4000-8000-000000000301', 'income', 'Service offerings', 'Dâng hiến buổi nhóm', 1),
    ('eeeeeeee-0000-4000-8000-000000000302', 'income', 'Other gifts', 'Dâng hiến khác', 2),
    ('eeeeeeee-0000-4000-8000-000000000311', 'expense', 'Venue rent', 'Thuê địa điểm', 1),
    ('eeeeeeee-0000-4000-8000-000000000312', 'expense', 'Utilities', 'Điện nước', 2),
    ('eeeeeeee-0000-4000-8000-000000000313', 'expense', 'Equipment', 'Thiết bị', 3);

-- The Treasury group is chosen in finance settings (plan D18).
update public.finance_settings set treasury_group_id =
    (select id from public.groups where kind = 'ministry' and name_en = 'Treasury Team');

-- Offering counts (US2): two people each; one in every state ---------------------------------
insert into public.offering_counts
    (id, service_date, service_name, status, note, mismatch_note, created_by, confirmed_by,
     confirmed_at, posted_by, posted_at, created_at) values
    ('eeeeeeee-0000-4000-8000-000000000501', '2026-11-01', 'Sunday service (fake)', 'posted', null, null,
        'aaaaaaaa-0000-4000-8000-000000000008', 'aaaaaaaa-0000-4000-8000-000000000010',
        '2026-11-01 12:10+07', 'aaaaaaaa-0000-4000-8000-000000000005', '2026-11-02 09:00+07', '2026-11-01 12:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000502', '2026-11-08', 'Sunday service (fake)', 'posted', null, null,
        'aaaaaaaa-0000-4000-8000-000000000010', 'aaaaaaaa-0000-4000-8000-000000000008',
        '2026-11-08 12:15+07', 'aaaaaaaa-0000-4000-8000-000000000005', '2026-11-09 09:00+07', '2026-11-08 12:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000503', '2026-12-06', 'Sunday service (fake)', 'posted', null, null,
        'aaaaaaaa-0000-4000-8000-000000000008', 'aaaaaaaa-0000-4000-8000-000000000010',
        '2026-12-06 12:10+07', 'aaaaaaaa-0000-4000-8000-000000000005', '2026-12-07 09:00+07', '2026-12-06 12:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000504', '2026-12-09', 'Midweek prayer (fake)', 'confirmed', null, null,
        'aaaaaaaa-0000-4000-8000-000000000010', 'aaaaaaaa-0000-4000-8000-000000000008',
        '2026-12-09 21:10+07', null, null, '2026-12-09 21:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000505', '2026-12-10', 'Youth night (fake)', 'pending',
        'Counted with the youth leader present.', null,
        'aaaaaaaa-0000-4000-8000-000000000010', null, null, null, null, '2026-12-10 21:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000506', '2026-12-10', 'Women''s fellowship (fake)', 'mismatch', null,
        'Kiểm lại: tôi đếm được 650.000đ.',
        'aaaaaaaa-0000-4000-8000-000000000008', null, null, null, null, '2026-12-10 18:00+07');

insert into public.offering_count_lines (count_id, fund_id, amount) values
    ('eeeeeeee-0000-4000-8000-000000000501', 'eeeeeeee-0000-4000-8000-000000000101', 2400000),
    ('eeeeeeee-0000-4000-8000-000000000502', 'eeeeeeee-0000-4000-8000-000000000101', 2100000),
    ('eeeeeeee-0000-4000-8000-000000000502', 'eeeeeeee-0000-4000-8000-000000000102', 300000),
    ('eeeeeeee-0000-4000-8000-000000000503', 'eeeeeeee-0000-4000-8000-000000000101', 2600000),
    ('eeeeeeee-0000-4000-8000-000000000504', 'eeeeeeee-0000-4000-8000-000000000101', 450000),
    ('eeeeeeee-0000-4000-8000-000000000505', 'eeeeeeee-0000-4000-8000-000000000101', 380000),
    ('eeeeeeee-0000-4000-8000-000000000506', 'eeeeeeee-0000-4000-8000-000000000101', 600000);

-- The ledger (US4, US5) ------------------------------------------------------------------------
insert into public.finance_transactions
    (id, occurred_on, kind, fund_id, account_id, amount, description, category_id,
     donor_person_id, offering_count_id, transfer_id, voided_at, voided_by, void_reason, created_by) values
    -- Opening balances
    ('eeeeeeee-0000-4000-8000-000000000401', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 5000000, 'Opening balance (fake)', null, null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000402', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 20000000, 'Opening balance (fake)', null, null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000403', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000202', 3000000, 'Opening balance (fake)', null, null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000404', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000103',
        'eeeeeeee-0000-4000-8000-000000000203', 10000000, 'Opening balance (fake)', null, null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    -- November (closed)
    ('eeeeeeee-0000-4000-8000-000000000411', '2026-11-01', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 2400000, 'Sunday service (fake)', null, null,
        'eeeeeeee-0000-4000-8000-000000000501', null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000412', '2026-11-05', 'expense', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 3000000, 'November venue rent (fake)',
        'eeeeeeee-0000-4000-8000-000000000311', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000413', '2026-11-08', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 2100000, 'Sunday service (fake)', null, null,
        'eeeeeeee-0000-4000-8000-000000000502', null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000414', '2026-11-08', 'income', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000201', 300000, 'Sunday service (fake)', null, null,
        'eeeeeeee-0000-4000-8000-000000000502', null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000415', '2026-11-10', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 1000000, 'Bank transfer gift (fake)',
        'eeeeeeee-0000-4000-8000-000000000302', 'bbbbbbbb-0000-4000-8000-000000000002', null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000416', '2026-11-15', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 500000, 'Entered twice (fake)',
        'eeeeeeee-0000-4000-8000-000000000302', null, null, null, '2026-11-16 10:00+07',
        'aaaaaaaa-0000-4000-8000-000000000005', 'Nhập trùng với khoản ngày 10/11.', 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000417', '2026-11-20', 'expense', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 800000, 'Electricity and water (fake)',
        'eeeeeeee-0000-4000-8000-000000000312', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000418', '2026-11-25', 'transfer_out', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 1000000, 'Support for missions (fake)', null, null, null,
        'eeeeeeee-0000-4000-8000-0000000004f1', null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000419', '2026-11-25', 'transfer_in', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000202', 1000000, 'Support for missions (fake)', null, null, null,
        'eeeeeeee-0000-4000-8000-0000000004f1', null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    -- December (open)
    ('eeeeeeee-0000-4000-8000-000000000421', '2026-12-06', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 2600000, 'Sunday service (fake)', null, null,
        'eeeeeeee-0000-4000-8000-000000000503', null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000422', '2026-12-07', 'income', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000202', 500000, 'Gift for missions (fake)',
        'eeeeeeee-0000-4000-8000-000000000302', 'bbbbbbbb-0000-4000-8000-000000000007', null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000423', '2026-12-09', 'expense', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 1200000, 'Microphone stands (fake)',
        'eeeeeeee-0000-4000-8000-000000000313', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005');

-- Expense requests (US7): one in every state ----------------------------------------------------
insert into public.expense_requests
    (id, requested_by, group_id, purpose, amount_estimate, status, reviewed_by, reviewed_at,
     reject_reason, transaction_id, paid_by, paid_at, created_at) values
    ('eeeeeeee-0000-4000-8000-000000000601', 'aaaaaaaa-0000-4000-8000-000000000003',
        'dddddddd-0000-4000-8000-000000000001', 'Guitar strings for the small group (fake)', 450000,
        'pending', null, null, null, null, null, null, '2026-12-08 20:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000602', 'aaaaaaaa-0000-4000-8000-000000000007',
        (select id from public.groups where kind = 'ministry' and name_en = 'Media Team'),
        'Projector lamp (fake)', 2500000, 'approved', 'aaaaaaaa-0000-4000-8000-000000000002',
        '2026-12-05 09:00+07', null, null, null, null, '2026-12-04 15:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000603', 'aaaaaaaa-0000-4000-8000-000000000003',
        'dddddddd-0000-4000-8000-000000000001', 'New sofa for the meeting room (fake)', 6500000,
        'rejected', 'aaaaaaaa-0000-4000-8000-000000000013', '2026-11-20 09:00+07',
        'Chưa cần lúc này; mượn ghế của Hội Thánh trước.', null, null, null, '2026-11-18 19:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000604', 'aaaaaaaa-0000-4000-8000-000000000002',
        (select id from public.groups where kind = 'ministry' and name_en = 'Worship Team'),
        'Microphone stands (fake)', 1300000, 'paid', 'aaaaaaaa-0000-4000-8000-000000000013',
        '2026-12-03 10:00+07', null, 'eeeeeeee-0000-4000-8000-000000000423',
        'aaaaaaaa-0000-4000-8000-000000000005', '2026-12-09 10:00+07', '2026-12-02 18:00+07'),
    ('eeeeeeee-0000-4000-8000-000000000605', 'aaaaaaaa-0000-4000-8000-000000000007', null,
        'Extra HDMI cables (fake)', 300000, 'cancelled', null, null, null, null, null, null,
        '2026-12-01 11:00+07');

-- November is closed (US8) -------------------------------------------------------------------
insert into public.accounting_periods (month, closed_at, closed_by) values
    ('2026-11-01', '2026-12-02 09:00+07', 'aaaaaaaa-0000-4000-8000-000000000005');
insert into public.accounting_period_events (month, action, reason, actor_id, at) values
    ('2026-11-01', 'close', null, 'aaaaaaaa-0000-4000-8000-000000000005', '2026-12-02 09:00+07');

-- A question on the November report (US10).
insert into public.finance_report_comments (month, author_id, body, created_at) values
    ('2026-11-01', 'aaaaaaaa-0000-4000-8000-000000000013',
        'Bình luận giả: khoản 500.000đ ngày 15/11 đã hủy vì nhập trùng, đúng không?', '2026-12-03 08:00+07'),
    ('2026-11-01', 'aaaaaaaa-0000-4000-8000-000000000005',
        'Fake reply: yes, it was the same gift as on 10 November.', '2026-12-03 09:30+07');

select set_config('finance.internal', 'off', true);
commit;
