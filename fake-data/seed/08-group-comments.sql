-- Fake group comments for local development and tests (004 T025). Invented text only.
-- Never load into production. Fixed UUIDs so tests can reference them:
--   comments 7c7c7c7c-0000-4000-8000-0000000000NN
insert into public.group_comments (id, group_id, author_id, body, created_at, updated_at) values
    -- Hải Châu: the lead (leader@) and the Core Team Leader (coreleader@).
    ('7c7c7c7c-0000-4000-8000-000000000001', 'dddddddd-0000-4000-8000-000000000001',
        'aaaaaaaa-0000-4000-8000-000000000003', 'Bình luận giả: nhóm họp tối thứ Sáu tuần này.',
        '2026-12-02 19:00+07', '2026-12-02 19:00+07'),
    ('7c7c7c7c-0000-4000-8000-000000000002', 'dddddddd-0000-4000-8000-000000000001',
        'aaaaaaaa-0000-4000-8000-000000000013', 'Fake comment: thank you for the update.',
        '2026-12-03 08:30+07', '2026-12-03 08:30+07'),
    -- Sơn Trà: its lead Nguyễn Văn An (deacon@).
    ('7c7c7c7c-0000-4000-8000-000000000003', 'dddddddd-0000-4000-8000-000000000002',
        'aaaaaaaa-0000-4000-8000-000000000002', 'Bình luận giả: cần thêm người đón khách.',
        '2026-12-04 20:00+07', '2026-12-04 20:00+07');

-- Media Team (reports to Nguyễn Văn An, deacon@): a comment by its Core Team member.
insert into public.group_comments (id, group_id, author_id, body, created_at, updated_at)
select '7c7c7c7c-0000-4000-8000-000000000004', g.id, 'aaaaaaaa-0000-4000-8000-000000000002',
    'Bình luận giả: lịch trực máy chiếu tháng sau.', '2026-12-05 10:00+07', '2026-12-05 10:00+07'
from public.groups g where g.kind = 'ministry' and g.name_en = 'Media Team';
