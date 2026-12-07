-- Fake pastoral notes for local development and tests (004 T005). Invented text only.
-- Never load into production. Fixed UUIDs so tests can reference them:
--   notes ffffffff-0000-4000-8000-0000000000NN
insert into public.pastoral_notes (id, person_id, author_id, visited_on, body) values
    -- Pastoral Team visits Phạm Thị Hoa (Hải Châu group, in the Leader's scope).
    ('ffffffff-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000004',
        'aaaaaaaa-0000-4000-8000-000000000001', '2026-11-20', 'Ghi chú giả: thăm gia đình, cầu nguyện chung.'),
    -- The Leader visits their deputy Hoàng Gia Huy.
    ('ffffffff-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000011',
        'aaaaaaaa-0000-4000-8000-000000000003', '2026-11-28', 'Fake note: coffee after service.'),
    -- A Deacon visits Đặng Đức Đạt (Sơn Trà group, outside the Leader's scope).
    ('ffffffff-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000009',
        'aaaaaaaa-0000-4000-8000-000000000002', '2026-12-01', 'Ghi chú giả: thăm khi ốm.');
