-- Member details (owner, 2026-12-21): the new people columns are optional, only the listed values
-- are accepted, and Staff (Personnel) can read them but not change them.
-- Accounts: deacon …02 (members.manage), staff …04 (members.view).
begin;
select plan(7);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into public.people (id, full_name, faith)
      values ('bbbbbbbb-0000-4000-8000-0000000000f1', 'Người Giả Một', 'believer')$$,
    'A person needs none of the new details');
select lives_ok(
    $$update public.people set ethnicity = 'Kinh', baptism = 'baptized', marital_status = 'married',
        married_on = '2020-01-02', province = 'Gia Lai', faithful = false, joined_on = '2022-06-01'
      where id = 'bbbbbbbb-0000-4000-8000-0000000000f1'$$,
    'A member manager fills the new details');
select throws_ok(
    $$update public.people set baptism = 'maybe' where id = 'bbbbbbbb-0000-4000-8000-0000000000f1'$$,
    '23514', null, 'baptism is baptized or not_baptized');
select throws_ok(
    $$update public.people set marital_status = 'divorced' where id = 'bbbbbbbb-0000-4000-8000-0000000000f1'$$,
    '23514', null, 'marital status is single or married');
select throws_ok(
    $$update public.people set province = repeat('x', 121) where id = 'bbbbbbbb-0000-4000-8000-0000000000f1'$$,
    '23514', null, 'a place name has a length limit');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is(
    (select ethnicity from public.people where id = 'bbbbbbbb-0000-4000-8000-0000000000f1'),
    'Kinh', 'Staff read the new details');
update public.people set ethnicity = 'Thái' where id = 'bbbbbbbb-0000-4000-8000-0000000000f1';
select is(
    (select ethnicity from public.people where id = 'bbbbbbbb-0000-4000-8000-0000000000f1'),
    'Kinh', 'Staff cannot change them');

select * from finish();
rollback;
