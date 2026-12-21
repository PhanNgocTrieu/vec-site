-- Fake content for the public pages (Operation → Home Page, About Us, Visit Us, Contact,
-- Events). Invented text only. Never load into production.

insert into public.page_blocks (id, page, title_en, title_vi, body_en, body_vi, sort_order) values
    ('88888888-0000-4000-8000-000000000101', 'home', 'Welcome (fake)', 'Chào mừng (giả)',
     'A short welcome written for tests.', 'Lời chào ngắn viết cho việc kiểm thử.', 10),
    ('88888888-0000-4000-8000-000000000102', 'about', 'What we believe (fake)', 'Chúng tôi tin (giả)',
     'Fake paragraph about the faith of the church.', 'Đoạn giả nói về đức tin của Hội Thánh.', 10),
    ('88888888-0000-4000-8000-000000000103', 'about', 'Statement of faith (fake)', 'Tuyên xưng đức tin (giả)',
     'Fake statement of faith.', 'Bản tuyên xưng đức tin giả.', 20),
    ('88888888-0000-4000-8000-000000000104', 'visit', 'First time here? (fake)', 'Lần đầu đến? (giả)',
     'Fake advice for a first visit.', 'Lời khuyên giả cho người đến lần đầu.', 10),
    ('88888888-0000-4000-8000-000000000105', 'contact', 'Write to us (fake)', 'Viết thư cho chúng tôi (giả)',
     'Fake note on the contact page.', 'Ghi chú giả ở trang liên hệ.', 10);

update public.church_info set
    address = 'Fake street 1, Fake district, Ho Chi Minh City',
    service_times_en = 'Sunday 10:00 (fake)',
    service_times_vi = 'Chủ nhật 10:00 (giả)',
    phone = '000 000 0000',
    email = 'hello@vision-fake.test',
    map_url = 'https://example.com/map',
    facebook_url = 'https://example.com/facebook';

insert into public.public_events (id, title_en, title_vi, description_en, description_vi, location,
    starts_at, ends_at, featured, publish_at) values
    ('88888888-0000-4000-8000-000000000201', 'Christmas service (fake)', 'Thánh lễ Giáng Sinh (giả)',
     'Fake description of the Christmas service.', 'Mô tả giả của buổi thờ phượng Giáng Sinh.',
     'Fake hall', '2026-12-24 19:00+07', '2026-12-24 21:00+07', true, '2026-12-01 08:00+07'),
    ('88888888-0000-4000-8000-000000000202', 'Spring picnic (fake)', 'Dã ngoại mùa xuân (giả)',
     null, null, 'Fake park', '2027-03-20 09:00+07', '2027-03-20 15:00+07', false, null);
