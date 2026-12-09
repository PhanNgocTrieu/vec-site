-- 004-members T007: search_people, person_lookup, possible_duplicates, import_people, and
-- spike S2 (list speed with 2,000 people, made inside this transaction, never seeded).
-- Seed: 15 people, 13 active (Đỗ Thị Diệu deceased, Bùi Thu Trang moved away).
begin;
select plan(49);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

select is(public.search_terms('  Nguyễn   VĂN '), array['nguyen', 'van'], 'search terms: accent-free, lower case');
select is(public.search_terms('+84 900'), array['0', '900'], 'search terms: +84 becomes 0');
select is(public.search_terms('50%_\'), array['50\%\_\\'], 'search terms: LIKE wildcards escaped');
select is(public.search_terms(''), '{}'::text[], 'search terms: empty input');

-- search_people as Pastoral Team (members.view) ---------------------------------------------
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select set_eq(
    $$select full_name from public.search_people(query => 'nguyen van')$$,
    array['Nguyễn Văn An', 'Nguyễn Văn Bình'], '"nguyen van" finds "Nguyễn Văn …"');
select set_eq(
    $$select full_name from public.search_people(query => 'DANG duc')$$,
    array['Đặng Đức Đạt'], 'đ/Đ and upper case');
select set_eq(
    $$select full_name from public.search_people(query => '000 006')$$,
    array['Võ Văn Dũng'], 'part of a phone number (stored as +84 …)');
select set_eq(
    $$select full_name from public.search_people(query => '+84 900 000 006')$$,
    array['Võ Văn Dũng'], 'a +84 phone number finds the 0… form');
select set_eq(
    $$select full_name from public.search_people(query => 'smith@')$$,
    array['John Smith', 'Mary Smith'], 'part of an email');
select set_eq(
    $$select full_name from public.search_people(query => 'tina')$$,
    array[]::text[], 'other names are searched, but a moved-away person is hidden by default');
select set_eq(
    $$select full_name from public.search_people(query => 'tina', include_inactive => true)$$,
    array['Bùi Thu Trang'], 'include_inactive shows them');
select is((select total_count::int from public.search_people() limit 1), 13, 'default: active people only');
select is((select total_count::int from public.search_people(include_inactive => true) limit 1), 15, 'include_inactive: everyone');
select set_eq(
    $$select full_name from public.search_people(activity => 'deceased')$$,
    array['Đỗ Thị Diệu'], 'filter: activity');
select is((select count(*)::int from public.search_people(faith => 'non_believer')), 4, 'filter: faith');
select is((select count(*)::int from public.search_people(gender => 'female')), 4, 'filter: gender');
select set_eq(
    $$select full_name from public.search_people(unconfirmed => true)$$,
    array['Võ Văn Dũng', 'Ngô Quốc Bảo'], 'filter: consent not confirmed');
select is(
    (select count(*)::int from public.search_people(group_id => 'dddddddd-0000-4000-8000-000000000001')),
    4, 'filter: current members of a group');
select set_eq(
    $$select full_name from public.search_people(baptized_from => '2009-01-01', baptized_to => '2016-12-31')$$,
    array['Nguyễn Văn An', 'Trần Thị Bích'], 'filter: baptized in a date range');
select set_eq(
    $$select full_name from public.search_people(joined_from => '2017-01-01', joined_to => '2017-12-31')$$,
    array['Nguyễn Văn An'], 'filter: joined in a date range');
select results_eq(
    $$select count(*)::int, min(total_count)::int from public.search_people(page => 3, page_size => 5)$$,
    $$values (3, 13)$$, 'paging: the last page of 13 in pages of 5');
select is(
    (select household_name from public.search_people(query => 'pham thi hoa')),
    'Gia đình anh An (giả)', 'household name');
select is(
    (select groups from public.search_people(query => 'andy')),
    '[{"id": "dddddddd-0000-4000-8000-000000000002", "name_en": "Son Tra group (fake)", "name_vi": "Nhóm Sơn Trà (giả)", "role": "lead"}]'::jsonb,
    'current groups with role');

-- Leader: the list holds their scope; lookup and groups cover the church (T026) ----------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select is((select total_count::int from public.search_people() limit 1), 4, 'leader: only the people of their group');
select is(
    (select jsonb_array_length(groups) from public.search_people(query => 'hoang gia huy')),
    2, 'leader: a member''s other groups are shown too (groups.view, T026)');
select is(
    (select household_name from public.search_people(query => 'pham thi hoa')),
    'Gia đình anh An (giả)', 'leader: households of people in scope');
-- Since 004 T026 (plan D24) the name lookup covers the whole church (members.lookup).
select set_eq(
    $$select full_name from public.person_lookup('nguyen')$$,
    array['Nguyễn Văn An', 'Nguyễn Minh Khang', 'Nguyễn Văn Bình'], 'leader: name lookup across the church (T026)');
select is((select count(*)::int from public.search_people(query => 'nguyen')), 0, 'leader: the list still holds only their scope');

-- Treasurer: no list, name lookup only ------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000005');
select is((select count(*)::int from public.search_people(include_inactive => true)), 0, 'treasurer: the list is empty');
select set_eq(
    $$select full_name from public.person_lookup('nguyen')$$,
    array['Nguyễn Văn An', 'Nguyễn Minh Khang', 'Nguyễn Văn Bình'], 'treasurer: looks up names');
select is(
    (select household_name from public.person_lookup('nguyen minh khang')),
    'Gia đình anh An (giả)', 'treasurer: with the household name');
select is(
    pg_get_function_result('public.person_lookup(text, int)'::regprocedure),
    'TABLE(id uuid, full_name text, household_name text)', 'person_lookup returns exactly three columns');
select is((select count(*)::int from public.person_lookup('')), 0, 'an empty lookup returns nothing');

-- Media: neither ----------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000007');
select throws_ok($$select * from public.person_lookup('nguyen')$$, '42501', null, 'media cannot look up people');
select throws_ok($$select public.import_people('[{"full_name": "Fake X", "faith": "believer"}]')$$,
    '42501', null, 'media cannot import');

-- Duplicates (members.manage) ---------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000006');
select results_eq(
    $$select full_name, matches from public.possible_duplicates('nguyen  van AN')$$,
    $$values ('Nguyễn Văn An'::text, array['name'])$$, 'duplicate: same name without accents');
select results_eq(
    $$select full_name, matches from public.possible_duplicates('Somebody Else', '+84 900 000 001', 'AN.NGUYEN@vision-fake.test')$$,
    $$values ('Nguyễn Văn An'::text, array['email', 'phone'])$$, 'duplicate: phone (+84/0) and email (any case)');
select is(
    (select count(*)::int from public.possible_duplicates('Nguyễn Văn An', exclude_id => 'bbbbbbbb-0000-4000-8000-000000000001')),
    0, 'duplicate: the record being edited is excluded');
select results_eq(
    $$select candidate, full_name from public.possible_duplicates_many(
        '[{"full_name": "Fake Nobody"}, {"full_name": "John Smith"}, {"email": "emily@vision-fake.test"}]')$$,
    $$values (1, 'John Smith'::text), (2, 'Emily Fake'::text)$$, 'duplicates for a batch, by position');

-- Import ------------------------------------------------------------------------------------
select is(
    public.import_people('[
        {"full_name": " Fake Nhập Một ", "faith": "believer", "phone": "0900 000 101", "birth_date": "1990-01-02", "consent_on": "2026-12-07"},
        {"full_name": "Fake Nhập Hai", "faith": "non_believer", "gender": "female", "email": "nhap.hai@vision-fake.test"}]'),
    2, 'secretary imports two rows');
select throws_ok(
    $$select public.import_people('[
        {"full_name": "Fake Nhập Ba", "faith": "believer"},
        {"full_name": "Fake Nhập Bốn", "faith": "maybe"}]')$$,
    '23514', null, 'one bad row: the import fails');
select throws_like(
    $$select public.import_people('[{"full_name": "Fake Nhập Năm", "faith": "believer", "birth_date": "31/12/1990"}]')$$,
    'Row 1: %', 'the error names the row');
reset role;
select is(
    (select count(*)::int from public.people where full_name like 'Fake Nhập%'), 2,
    'only the first import added people (all or nothing)');
select is(
    (select search_text from public.people where full_name = 'Fake Nhập Một'),
    'fake nhap mot 0900000101', 'imported rows are trimmed and searchable');
select is(
    (select count(*)::int from audit.log
     where table_name = 'public.people' and action = 'insert'
       and actor_id = 'aaaaaaaa-0000-4000-8000-000000000006'),
    2, 'the import is logged under the secretary');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select throws_ok($$select public.import_people('[{"full_name": "Fake X", "faith": "believer"}]')$$,
    '42501', null, 'deacon (no members.import) cannot import');
select throws_ok($$select * from public.possible_duplicates('Nguyễn Văn An')$$,
    '42501', null, 'deacon cannot run the duplicate check');
reset role;

-- Spike S2: 2,000 more people, 300 of them in the Leader's group -----------------------------
insert into public.people (id, full_name, faith, phone, consent_on)
select ('eeeeeeee-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
    'Fake Người Số ' || n, case when n % 3 = 0 then 'non_believer' else 'believer' end,
    '0911 ' || lpad(n::text, 6, '0'), '2026-01-01'
from generate_series(1, 2000) as n;
insert into public.group_members (group_id, person_id, role, started_on)
select 'dddddddd-0000-4000-8000-000000000001', ('eeeeeeee-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
    'member', '2026-01-01'
from generate_series(1, 300) as n;
analyze public.people;
analyze public.group_members;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select performs_ok(
    $$select * from public.search_people(query => 'nguoi so 1', page_size => 25)$$, 250,
    'S2: pastoral searches 2,000+ people in under 250 ms');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000003');
select performs_ok(
    $$select * from public.search_people(page_size => 25)$$, 250,
    'S2: the leader''s first page (RLS per row) in under 250 ms');
reset role;

select * from finish();
rollback;
