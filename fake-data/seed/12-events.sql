-- Fake events and registrations for local development and tests (005 T006, plan section 6).
-- Invented names only. Never load into production: pnpm check:no-fake-data looks for the
-- ids below (events 99999999-0000-4000-8000-0000000002NN, registrations …0000000003NN) and
-- the fake emails.
--
--   * fake-christmas-concert: public, published, 50 seats, one optional question.
--   * fake-retreat: public, published, 4 seats, full, two people on the waiting list.
--   * fake-worship-night: internal event of the Worship Team.
--   * fake-easter-picnic: public, 100 days ago; its registration is due to be erased (T005).

begin;

insert into public.events (id, slug, title_en, title_vi, description_en, description_vi,
    location, starts_at, ends_at, is_public, published_at, group_id, registration_enabled,
    capacity, registration_deadline, questions) values
    ('99999999-0000-4000-8000-000000000201', 'fake-christmas-concert',
     'Christmas concert (fake)', 'Hòa nhạc Giáng Sinh (giả)',
     'An evening of carols for the whole family.', 'Một buổi tối thánh ca cho cả gia đình.',
     'Fake hall, Da Nang', ((current_date + 20) + time '19:00') at time zone 'Asia/Ho_Chi_Minh',
     ((current_date + 20) + time '21:00') at time zone 'Asia/Ho_Chi_Minh', true, now() - interval '3 days',
     null, true, 50, null,
     '[{"id": "diet", "labelEn": "Any food needs?", "labelVi": "Bạn có yêu cầu gì về ăn uống?", "required": false}]'),
    ('99999999-0000-4000-8000-000000000202', 'fake-retreat',
     'Church retreat (fake)', 'Tĩnh tâm Hội Thánh (giả)',
     'Two days away together.', 'Hai ngày tĩnh tâm cùng nhau.',
     'Fake retreat centre', ((current_date + 30) + time '08:00') at time zone 'Asia/Ho_Chi_Minh',
     ((current_date + 31) + time '17:00') at time zone 'Asia/Ho_Chi_Minh', true, now() - interval '10 days',
     null, true, 4, ((current_date + 25) + time '23:59') at time zone 'Asia/Ho_Chi_Minh', '[]'),
    ('99999999-0000-4000-8000-000000000203', 'fake-worship-night',
     'Worship team night (fake)', 'Đêm của Ban Thờ Phượng (giả)', null, null,
     'Fake church room', ((current_date + 7) + time '19:30') at time zone 'Asia/Ho_Chi_Minh', null,
     false, null, (select id from public.groups where name_en = 'Worship Team'), true, null, null, '[]'),
    ('99999999-0000-4000-8000-000000000204', 'fake-easter-picnic',
     'Easter picnic (fake)', 'Dã ngoại Phục Sinh (giả)', null, null,
     'Fake park', now() - interval '100 days', null, true, now() - interval '130 days',
     null, true, null, null, '[]');

insert into public.event_registrations (id, event_id, full_name, email, phone, guests, answers,
    consent_on, status, source) values
    ('99999999-0000-4000-8000-000000000301', '99999999-0000-4000-8000-000000000201',
     'Fake Guest Anna', 'anna.guest@vision-fake.test', null, 2, '{"diet": "Vegetarian"}',
     current_date - 2, 'registered', 'public'),
    ('99999999-0000-4000-8000-000000000302', '99999999-0000-4000-8000-000000000201',
     'Fake Guest Bao', null, '0900 000 601', 0, '{}', current_date - 1, 'registered', 'public'),
    ('99999999-0000-4000-8000-000000000303', '99999999-0000-4000-8000-000000000202',
     'Fake Guest Chi', 'chi.guest@vision-fake.test', null, 1, '{}', current_date - 9,
     'registered', 'public'),
    ('99999999-0000-4000-8000-000000000304', '99999999-0000-4000-8000-000000000202',
     'Fake Guest Duc', 'duc.guest@vision-fake.test', null, 1, '{}', current_date - 8,
     'registered', 'public'),
    ('99999999-0000-4000-8000-000000000305', '99999999-0000-4000-8000-000000000202',
     'Fake Guest Em', 'em.guest@vision-fake.test', null, 0, '{}', current_date - 7,
     'waitlisted', 'public'),
    ('99999999-0000-4000-8000-000000000306', '99999999-0000-4000-8000-000000000202',
     'Fake Guest Giang', 'giang.guest@vision-fake.test', null, 1, '{}', current_date - 6,
     'waitlisted', 'public'),
    ('99999999-0000-4000-8000-000000000307', '99999999-0000-4000-8000-000000000203',
     'Trần Thị Bích', null, '0900 000 602', 0, '{}', current_date - 1, 'registered', 'admin'),
    ('99999999-0000-4000-8000-000000000308', '99999999-0000-4000-8000-000000000204',
     'Fake Guest Hai', 'hai.guest@vision-fake.test', null, 3, '{}', current_date - 110,
     'registered', 'public');

commit;
