-- Fake small groups and group memberships for local development and tests (004 T003).
-- The five ministries come from the migration; only the small groups here are fake.
-- Never load into production. Fixed UUIDs so tests can reference them:
--   small groups dddddddd-0000-4000-8000-0000000000NN
insert into public.groups (id, kind, name_en, name_vi) values
    ('dddddddd-0000-4000-8000-000000000001', 'small_group', 'Hai Chau group (fake)', 'Nhóm Hải Châu (giả)'),
    ('dddddddd-0000-4000-8000-000000000002', 'small_group', 'Son Tra group (fake)', 'Nhóm Sơn Trà (giả)');

insert into public.group_members (group_id, person_id, role, started_on, ended_on) values
    -- Hải Châu: led by Lê Hoàng Long (leader@ account). The Leader scope in tests.
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000003', 'lead', '2025-01-05', null),
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000011', 'deputy', '2025-06-01', null),
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000004', 'member', '2025-01-05', null),
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000007', 'member', '2026-02-01', null),
    -- A past member: history only, outside the Leader scope.
    ('dddddddd-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000013', 'member', '2025-01-05', '2026-03-01'),
    -- Sơn Trà: led by Nguyễn Văn An (deacon@ account; deacon and group lead at once).
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 'lead', '2024-09-01', null),
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000008', 'member', '2024-09-01', null),
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000009', 'member', '2024-09-01', null),
    ('dddddddd-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000015', 'member', '2025-03-01', null);

-- Ministries (created by the migration, found by name).
insert into public.group_members (group_id, person_id, role, started_on)
select g.id, v.person_id::uuid, v.role, v.started_on::date
from (values
    ('Media Team', 'bbbbbbbb-0000-4000-8000-000000000011', 'member', '2025-02-01'),
    ('Media Team', 'bbbbbbbb-0000-4000-8000-000000000014', 'member', '2026-04-12'),
    ('Worship Team', 'bbbbbbbb-0000-4000-8000-000000000002', 'lead', '2023-01-01'),
    ('Worship Team', 'bbbbbbbb-0000-4000-8000-000000000012', 'member', '2023-01-01')
) as v (group_name, person_id, role, started_on)
join public.groups g on g.name_en = v.group_name and g.kind = 'ministry';
