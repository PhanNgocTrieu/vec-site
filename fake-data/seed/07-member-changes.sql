-- Fake member change requests for local development and tests (004 T024). Invented data.
-- Never load into production. Fixed UUIDs so tests can reference them:
--   requests 9e9e9e9e-0000-4000-8000-0000000000NN
-- One pending request: the Leader (leader@, lead of Hải Châu) asks to change the phone of
-- Phạm Thị Hoa, a member of that group (plan 11.5), based on the record as seeded.
insert into public.member_change_requests (id, person_id, requested_by, changes, base_version, created_at)
select '9e9e9e9e-0000-4000-8000-000000000001', p.id, 'aaaaaaaa-0000-4000-8000-000000000003',
    jsonb_build_object('phone', jsonb_build_object('old', p.phone, 'new', '0900 000 044')),
    p.version, '2026-12-01 09:00+07'
from public.people p
where p.id = 'bbbbbbbb-0000-4000-8000-000000000004';
