-- Fake people for local development and tests.
-- Every name, phone number, email and address here is invented. Never load into production.
-- Fixed UUIDs so tests can reference them:
--   people     bbbbbbbb-0000-4000-8000-0000000000NN

-- Each fake account got a member record of its own when 01-users.sql added it (migration
-- account_person). The four below have a full record instead; the other nine keep theirs.
delete from public.people where profile_id in (
    'aaaaaaaa-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000003',
    'aaaaaaaa-0000-4000-8000-000000000006', 'aaaaaaaa-0000-4000-8000-000000000013'
);

insert into public.people (
    id, full_name, other_name, gender, birth_date, phone, email,
    faith, activity, consent_on, profile_id
) values
    -- Linked to fake admin accounts (01-users.sql): deacon, secretary, leader (and Dũng below).
    ('bbbbbbbb-0000-4000-8000-000000000001', 'Nguyễn Văn An', 'Andy', 'male', '1985-05-17', '0900 000 001', 'an.nguyen@vision-fake.test',
        'believer', 'active', '2026-01-10', 'aaaaaaaa-0000-4000-8000-000000000002'),
    ('bbbbbbbb-0000-4000-8000-000000000002', 'Trần Thị Bích', null, 'female', '1990-12-01', '0900 000 002', 'bich.tran@vision-fake.test',
        'believer', 'active', '2026-01-10', 'aaaaaaaa-0000-4000-8000-000000000006'),
    ('bbbbbbbb-0000-4000-8000-000000000003', 'Lê Hoàng Long', 'Leo', 'male', '1992-03-08', '0900 000 003', 'long.le@vision-fake.test',
        'believer', 'active', '2026-01-10', 'aaaaaaaa-0000-4000-8000-000000000003'),
    ('bbbbbbbb-0000-4000-8000-000000000004', 'Phạm Thị Hoa', null, 'female', '1987-09-20', '0900 000 004', null,
        'believer', 'active', '2026-01-10', null),
    ('bbbbbbbb-0000-4000-8000-000000000005', 'Nguyễn Minh Khang', null, 'male', '2012-06-01', null, null,
        'believer', 'active', '2026-01-10', null),
    -- Dũng is linked to the fake Core Team Leader account.
    ('bbbbbbbb-0000-4000-8000-000000000006', 'Võ Văn Dũng', null, 'male', '1988-02-14', '+84 900 000 006', null,
        'non_believer', 'active', null, 'aaaaaaaa-0000-4000-8000-000000000013'),
    -- Foreigners.
    ('bbbbbbbb-0000-4000-8000-000000000007', 'John Smith', null, 'male', '1980-07-04', null, 'john.smith@vision-fake.test',
        'believer', 'active', '2026-02-01', null),
    ('bbbbbbbb-0000-4000-8000-000000000008', 'Mary Smith', null, 'female', '1982-10-30', null, 'mary.smith@vision-fake.test',
        'believer', 'active', '2026-02-01', null),
    -- Letters with "đ" for accent-free search.
    ('bbbbbbbb-0000-4000-8000-000000000009', 'Đặng Đức Đạt', null, 'male', '1960-01-01', '0900.000.009', null,
        'believer', 'active', '2026-01-15', null),
    ('bbbbbbbb-0000-4000-8000-000000000010', 'Đỗ Thị Diệu', null, 'female', '1962-04-04', null, null,
        'believer', 'deceased', '2026-01-15', null),
    -- Single people: visitors, someone who moved away, consent not confirmed.
    ('bbbbbbbb-0000-4000-8000-000000000011', 'Hoàng Gia Huy', null, 'male', '2001-11-30', '0900 000 011', 'huy.hoang@vision-fake.test',
        'non_believer', 'active', '2026-03-01', null),
    ('bbbbbbbb-0000-4000-8000-000000000012', 'Bùi Thu Trang', 'Tina', 'female', '1999-08-08', '0900 000 012', null,
        'believer', 'moved_away', '2026-01-10', null),
    ('bbbbbbbb-0000-4000-8000-000000000013', 'Ngô Quốc Bảo', null, 'male', null, '0900 000 013', null,
        'non_believer', 'active', null, null),
    ('bbbbbbbb-0000-4000-8000-000000000014', 'Emily Fake', null, 'female', '2003-02-28', null, 'emily@vision-fake.test',
        'non_believer', 'active', '2026-04-12', null),
    ('bbbbbbbb-0000-4000-8000-000000000015', 'Nguyễn Văn Bình', null, 'male', '1995-05-05', '0900 000 015', null,
        'believer', 'active', '2026-01-10', null);

-- Member details (all invented): ethnicity, baptism, marriage, home, study or work, Vision.
-- Phạm Thị Hoa keeps every new field empty, so tests see how a blank shows ("-").
update public.people set
    ethnicity = 'Kinh', baptism = 'baptized', faithful = true, joined_on = '2019-03-10',
    former_church = 'Hội thánh (giả) Một', marital_status = 'married', married_on = '2012-05-20',
    village = 'Thôn Giả 1', commune = 'Xã Giả', district = 'Huyện Giả', province = 'Gia Lai',
    occupation = 'Kỹ sư (giả)'
where id = 'bbbbbbbb-0000-4000-8000-000000000001';
update public.people set
    ethnicity = 'Jrai', baptism = 'not_baptized', faithful = false, joined_on = '2024-01-07',
    marital_status = 'single', province = 'Kon Tum',
    major = 'Công nghệ thông tin (giả)', school = 'Trường Cao đẳng Giả'
where id = 'bbbbbbbb-0000-4000-8000-000000000003';

-- Milestones (free text, invented). Phạm Thị Hoa has none, to show the empty list.
insert into public.person_milestones (person_id, content, happened_on) values
    ('bbbbbbbb-0000-4000-8000-000000000001', 'Gia nhập Hội Thánh (giả)', '2019-03-10'),
    ('bbbbbbbb-0000-4000-8000-000000000001', 'Phép báp-têm (giả)', '2020-04-12'),
    ('bbbbbbbb-0000-4000-8000-000000000001', 'Nhận chức vụ giúp việc (giả)', null);
