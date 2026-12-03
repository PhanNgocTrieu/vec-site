-- FAKE DATA ONLY. Titles for the test accounts in 01-users.sql.
-- Titles are display only: they deliberately do not match positions (e.g. a Senior Pastor title
-- on a Pastoral Team account, but also a Deacon title on a Staff account) so tests can prove
-- that titles never grant permissions.

insert into public.user_titles (user_id, title_id)
select u.user_id::uuid, t.id
from (values
    ('aaaaaaaa-0000-4000-8000-000000000001', 'senior_pastor'),
    ('aaaaaaaa-0000-4000-8000-000000000002', 'deacon'),
    ('aaaaaaaa-0000-4000-8000-000000000003', 'small_group_leader'),
    ('aaaaaaaa-0000-4000-8000-000000000004', 'deacon'),
    ('aaaaaaaa-0000-4000-8000-000000000004', 'full_time_staff'),
    ('aaaaaaaa-0000-4000-8000-000000000005', 'ministry_leader'),
    ('aaaaaaaa-0000-4000-8000-000000000006', 'associate_pastor')
) as u (user_id, title_code)
join public.titles t on t.code = u.title_code;
