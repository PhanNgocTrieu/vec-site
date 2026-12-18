-- Fake events for local development and tests. Invented names only. Never load into
-- production: pnpm check:no-fake-data looks for the ids below (events
-- 99999999-0000-4000-8000-0000000002NN).
--
--   * fake-christmas-concert, fake-retreat: public and published.
--   * fake-worship-night: internal event of the Worship Team.
--   * fake-easter-picnic: public, 100 days ago.

insert into public.events (id, slug, title_en, title_vi, description_en, description_vi,
    location, starts_at, ends_at, is_public, published_at, group_id) values
    ('99999999-0000-4000-8000-000000000201', 'fake-christmas-concert',
     'Christmas concert (fake)', 'Hòa nhạc Giáng Sinh (giả)',
     'An evening of carols for the whole family.', 'Một buổi tối thánh ca cho cả gia đình.',
     'Fake hall, Da Nang', ((current_date + 20) + time '19:00') at time zone 'Asia/Ho_Chi_Minh',
     ((current_date + 20) + time '21:00') at time zone 'Asia/Ho_Chi_Minh', true, now() - interval '3 days',
     null),
    ('99999999-0000-4000-8000-000000000202', 'fake-retreat',
     'Church retreat (fake)', 'Tĩnh tâm Hội Thánh (giả)',
     'Two days away together.', 'Hai ngày tĩnh tâm cùng nhau.',
     'Fake retreat centre', ((current_date + 30) + time '08:00') at time zone 'Asia/Ho_Chi_Minh',
     ((current_date + 31) + time '17:00') at time zone 'Asia/Ho_Chi_Minh', true, now() - interval '10 days',
     null),
    ('99999999-0000-4000-8000-000000000203', 'fake-worship-night',
     'Worship team night (fake)', 'Đêm của Ban Thờ Phượng (giả)', null, null,
     'Fake church room', ((current_date + 7) + time '19:30') at time zone 'Asia/Ho_Chi_Minh', null,
     false, null, (select id from public.groups where name_en = 'Worship Team')),
    ('99999999-0000-4000-8000-000000000204', 'fake-easter-picnic',
     'Easter picnic (fake)', 'Dã ngoại Phục Sinh (giả)', null, null,
     'Fake park', now() - interval '100 days', null, true, now() - interval '130 days',
     null);
