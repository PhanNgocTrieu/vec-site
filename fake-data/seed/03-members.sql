-- Fake people, households and milestones for local development and tests (004 T002).
-- Every name, phone number, email and address here is invented. Never load into production.
-- Fixed UUIDs so tests can reference them:
--   people     bbbbbbbb-0000-4000-8000-0000000000NN
--   households cccccccc-0000-4000-8000-0000000000NN

insert into public.households (id, name, address) values
    ('cccccccc-0000-4000-8000-000000000001', 'Gia đình anh An (giả)', '1 Đường Giả, Hải Châu, Đà Nẵng'),
    ('cccccccc-0000-4000-8000-000000000002', 'Gia đình chị Bích (giả)', '2 Đường Giả, Thanh Khê, Đà Nẵng'),
    ('cccccccc-0000-4000-8000-000000000003', 'Fake Smith family', '3 Fake Street, Sơn Trà, Đà Nẵng'),
    ('cccccccc-0000-4000-8000-000000000004', 'Gia đình ông Đạt (giả)', '4 Đường Giả, Liên Chiểu, Đà Nẵng');

-- An empty, archived household (its members moved on).
insert into public.households (id, name, address, archived_at) values
    ('cccccccc-0000-4000-8000-000000000005', 'Gia đình cũ (giả)', null, now());

insert into public.people (
    id, full_name, other_name, gender, birth_date, phone, email,
    faith, activity, household_id, household_relation, consent_on, profile_id
) values
    -- Linked to fake admin accounts (01-users.sql): deacon, secretary, leader (and Dũng below).
    ('bbbbbbbb-0000-4000-8000-000000000001', 'Nguyễn Văn An', 'Andy', 'male', '1985-05-17', '0900 000 001', 'an.nguyen@vision-fake.test',
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000001', 'head', '2026-01-10', 'aaaaaaaa-0000-4000-8000-000000000002'),
    ('bbbbbbbb-0000-4000-8000-000000000002', 'Trần Thị Bích', null, 'female', '1990-12-01', '0900 000 002', 'bich.tran@vision-fake.test',
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000002', 'head', '2026-01-10', 'aaaaaaaa-0000-4000-8000-000000000006'),
    ('bbbbbbbb-0000-4000-8000-000000000003', 'Lê Hoàng Long', 'Leo', 'male', '1992-03-08', '0900 000 003', 'long.le@vision-fake.test',
        'believer', 'active', null, null, '2026-01-10', 'aaaaaaaa-0000-4000-8000-000000000003'),
    -- Family of An.
    ('bbbbbbbb-0000-4000-8000-000000000004', 'Phạm Thị Hoa', null, 'female', '1987-09-20', '0900 000 004', null,
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000001', 'spouse', '2026-01-10', null),
    ('bbbbbbbb-0000-4000-8000-000000000005', 'Nguyễn Minh Khang', null, 'male', '2012-06-01', null, null,
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000001', 'child', '2026-01-10', null),
    -- Family of Bích. Dũng is linked to the fake Core Team Leader account (004 T019).
    ('bbbbbbbb-0000-4000-8000-000000000006', 'Võ Văn Dũng', null, 'male', '1988-02-14', '+84 900 000 006', null,
        'non_believer', 'active', 'cccccccc-0000-4000-8000-000000000002', 'spouse', null, 'aaaaaaaa-0000-4000-8000-000000000013'),
    -- Smith family (foreigners).
    ('bbbbbbbb-0000-4000-8000-000000000007', 'John Smith', null, 'male', '1980-07-04', null, 'john.smith@vision-fake.test',
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000003', 'head', '2026-02-01', null),
    ('bbbbbbbb-0000-4000-8000-000000000008', 'Mary Smith', null, 'female', '1982-10-30', null, 'mary.smith@vision-fake.test',
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000003', 'spouse', '2026-02-01', null),
    -- Đạt household: letters with "đ" for accent-free search.
    ('bbbbbbbb-0000-4000-8000-000000000009', 'Đặng Đức Đạt', null, 'male', '1960-01-01', '0900.000.009', null,
        'believer', 'active', 'cccccccc-0000-4000-8000-000000000004', 'head', '2026-01-15', null),
    ('bbbbbbbb-0000-4000-8000-000000000010', 'Đỗ Thị Diệu', null, 'female', '1962-04-04', null, null,
        'believer', 'deceased', 'cccccccc-0000-4000-8000-000000000004', 'spouse', '2026-01-15', null),
    -- Single people: visitors, someone who moved away, consent not confirmed.
    ('bbbbbbbb-0000-4000-8000-000000000011', 'Hoàng Gia Huy', null, 'male', '2001-11-30', '0900 000 011', 'huy.hoang@vision-fake.test',
        'non_believer', 'active', null, null, '2026-03-01', null),
    ('bbbbbbbb-0000-4000-8000-000000000012', 'Bùi Thu Trang', 'Tina', 'female', '1999-08-08', '0900 000 012', null,
        'believer', 'moved_away', null, null, '2026-01-10', null),
    ('bbbbbbbb-0000-4000-8000-000000000013', 'Ngô Quốc Bảo', null, 'male', null, '0900 000 013', null,
        'non_believer', 'active', null, null, null, null),
    ('bbbbbbbb-0000-4000-8000-000000000014', 'Emily Fake', null, 'female', '2003-02-28', null, 'emily@vision-fake.test',
        'non_believer', 'active', null, null, '2026-04-12', null),
    ('bbbbbbbb-0000-4000-8000-000000000015', 'Nguyễn Văn Bình', null, 'male', '1995-05-05', '0900 000 015', null,
        'believer', 'active', null, null, '2026-01-10', null);

insert into public.milestones (person_id, type_code, occurred_on, precision, note) values
    ('bbbbbbbb-0000-4000-8000-000000000001', 'believed', '2008-01-01', 'year', null),
    ('bbbbbbbb-0000-4000-8000-000000000001', 'baptized', '2009-04-12', 'day', 'Ghi chú giả'),
    ('bbbbbbbb-0000-4000-8000-000000000001', 'joined', '2017-06-01', 'month', null),
    ('bbbbbbbb-0000-4000-8000-000000000002', 'baptized', '2015-01-01', 'year', null),
    ('bbbbbbbb-0000-4000-8000-000000000003', 'baptized', '2018-12-24', 'day', null),
    ('bbbbbbbb-0000-4000-8000-000000000007', 'moved_in', '2023-08-01', 'month', null),
    ('bbbbbbbb-0000-4000-8000-000000000010', 'died', '2025-11-02', 'day', null),
    ('bbbbbbbb-0000-4000-8000-000000000012', 'moved_out', '2026-05-01', 'month', null);
