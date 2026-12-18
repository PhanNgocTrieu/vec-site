-- Documents (spec 3.2, decision 21): Staff read, Head Unit / Core Team / System admin
-- upload, edit and delete; files in the private documents bucket follow the same rule.
-- Accounts: deacon …02 (Core Team), staff …04.
begin;
select plan(9);

create function pg_temp.act_as(id text) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true);
$$;

select set_config('storage.allow_delete_query', 'true', true);
set local role authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select lives_ok(
    $$insert into storage.objects (bucket_id, name)
      values ('documents', '11111111-1111-4111-8111-111111111111.pdf')$$,
    'Core Team uploads a file');
select lives_ok(
    $$insert into public.documents (id, part, category, title, file_path, file_name, file_size)
      values ('77777777-0000-4000-8000-0000000000f1', 'church', 'program', 'Fake program',
              '11111111-1111-4111-8111-111111111111.pdf', 'program.pdf', 1234)$$,
    'Core Team saves the document');
select is(
    (select created_by::text from public.documents where id = '77777777-0000-4000-8000-0000000000f1'),
    'aaaaaaaa-0000-4000-8000-000000000002', 'the uploader is recorded');
select throws_ok(
    $$insert into public.documents (part, category, title, file_path, file_name, file_size)
      values ('record', 'program', 'Fake', '22222222-2222-4222-8222-222222222222.pdf', 'x.pdf', 1)$$,
    '23514', null, 'a category belongs to its part');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000004');
select is((select count(*)::int from public.documents), 1, 'Staff reads documents');
select is((select count(*)::int from storage.objects where bucket_id = 'documents'), 1,
          'Staff reads document files');
select throws_ok(
    $$insert into storage.objects (bucket_id, name)
      values ('documents', '33333333-3333-4333-8333-333333333333.pdf')$$,
    '42501', null, 'Staff does not upload');
select is_empty(
    $$delete from public.documents returning id$$, 'Staff does not delete documents');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000002');
select isnt_empty(
    $$delete from public.documents where id = '77777777-0000-4000-8000-0000000000f1' returning id$$,
    'Core Team deletes a document');

select * from finish();
rollback;
