-- Fake finance data for local development and tests (006 T006, plan section 6). Invented
-- names and amounts only. Never load into production: pnpm check:no-fake-data looks for
-- the ids below.
--
-- Fixed UUIDs, all eeeeeeee-0000-4000-8000-…:
--   funds 0000000001NN, money accounts 0000000002NN, categories 0000000003NN,
--   transactions 0000000004NN, expense requests 0000000006NN.
-- Accounts (01-users.sql): deacon …02, leader …03, treasurer …05, media …07,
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

-- The ledger (US4, US5) ------------------------------------------------------------------------
insert into public.finance_transactions
    (id, occurred_on, kind, fund_id, account_id, amount, description, category_id,
     donor_person_id, transfer_id, voided_at, voided_by, void_reason, created_by) values
    -- Opening balances
    ('eeeeeeee-0000-4000-8000-000000000401', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 5000000, 'Opening balance (fake)', null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000402', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 20000000, 'Opening balance (fake)', null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000403', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000202', 3000000, 'Opening balance (fake)', null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000404', '2026-11-01', 'opening', 'eeeeeeee-0000-4000-8000-000000000103',
        'eeeeeeee-0000-4000-8000-000000000203', 10000000, 'Opening balance (fake)', null, null, null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    -- November
    ('eeeeeeee-0000-4000-8000-000000000411', '2026-11-01', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 2400000, 'Sunday service (fake)', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000412', '2026-11-05', 'expense', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 3000000, 'November venue rent (fake)',
        'eeeeeeee-0000-4000-8000-000000000311', null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000413', '2026-11-08', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 2100000, 'Sunday service (fake)', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000414', '2026-11-08', 'income', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000201', 300000, 'Sunday service (fake)', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000415', '2026-11-10', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 1000000, 'Bank transfer gift (fake)',
        'eeeeeeee-0000-4000-8000-000000000302', 'bbbbbbbb-0000-4000-8000-000000000002', null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000416', '2026-11-15', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 500000, 'Entered twice (fake)',
        'eeeeeeee-0000-4000-8000-000000000302', null, null, '2026-11-16 10:00+07',
        'aaaaaaaa-0000-4000-8000-000000000005', 'Nhập trùng với khoản ngày 10/11.', 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000417', '2026-11-20', 'expense', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 800000, 'Electricity and water (fake)',
        'eeeeeeee-0000-4000-8000-000000000312', null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000418', '2026-11-25', 'transfer_out', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 1000000, 'Support for missions (fake)', null, null,
        'eeeeeeee-0000-4000-8000-0000000004f1', null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000419', '2026-11-25', 'transfer_in', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000202', 1000000, 'Support for missions (fake)', null, null,
        'eeeeeeee-0000-4000-8000-0000000004f1', null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    -- December
    ('eeeeeeee-0000-4000-8000-000000000421', '2026-12-06', 'income', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000201', 2600000, 'Sunday service (fake)', null, null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000422', '2026-12-07', 'income', 'eeeeeeee-0000-4000-8000-000000000102',
        'eeeeeeee-0000-4000-8000-000000000202', 500000, 'Gift for missions (fake)',
        'eeeeeeee-0000-4000-8000-000000000302', 'bbbbbbbb-0000-4000-8000-000000000007', null, null, null, null,
        'aaaaaaaa-0000-4000-8000-000000000005'),
    ('eeeeeeee-0000-4000-8000-000000000423', '2026-12-09', 'expense', 'eeeeeeee-0000-4000-8000-000000000101',
        'eeeeeeee-0000-4000-8000-000000000202', 1200000, 'Microphone stands (fake)',
        'eeeeeeee-0000-4000-8000-000000000313', null, null, null, null, null, 'aaaaaaaa-0000-4000-8000-000000000005');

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

select set_config('finance.internal', 'off', true);
commit;
