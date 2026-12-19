-- Documents (spec 3.2, decisions 21 and 33): the categories of documents become data
-- (public.document_types) that the leadership adds, renames and deletes in Functions →
-- Documents, instead of a fixed list in a check constraint. A type belongs to one part
-- ('church' or 'record'); a document's type must belong to the document's part. A type
-- that documents use cannot be deleted (on delete restrict).
--
-- Documents are PDF only from now on (decision 33): the bucket and the file_path check
-- accept PDF. The path check is NOT VALID so older rows with another extension stay
-- readable; new rows must be PDF.
--
-- documents.view reads the types; documents.manage adds, edits and deletes them.

create table public.document_types (
    id uuid primary key default gen_random_uuid(),
    part text not null check (part in ('church', 'record')),
    name_en text check (char_length(btrim(name_en)) between 1 and 80),
    name_vi text check (char_length(btrim(name_vi)) between 1 and 80),
    sort_order int not null default 100 check (sort_order between 0 and 9999),
    created_by uuid default auth.uid() references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint document_types_has_a_name check (name_en is not null or name_vi is not null),
    constraint document_types_id_part unique (id, part)
);
comment on table public.document_types is
    'Categories of documents, per part (church documents, records); managed in Functions → Documents.';

create trigger set_updated_at before update on public.document_types
    for each row execute function public.set_updated_at();
create trigger audit after insert or update or delete on public.document_types
    for each row execute function audit.log_change();

alter table public.document_types enable row level security;
revoke all on public.document_types from public, anon, authenticated;
grant select, insert, update, delete on public.document_types to authenticated;
grant all on public.document_types to service_role;

create policy "Document readers read document types" on public.document_types
    for select to authenticated using ((select public.has_permission('documents.view')));
create policy "Document managers add document types" on public.document_types
    for insert to authenticated with check ((select public.has_permission('documents.manage')));
create policy "Document managers edit document types" on public.document_types
    for update to authenticated
    using ((select public.has_permission('documents.manage')))
    with check ((select public.has_permission('documents.manage')));
create policy "Document managers delete document types" on public.document_types
    for delete to authenticated using ((select public.has_permission('documents.manage')));

insert into audit.table_permissions (table_name, permission_code)
values ('public.document_types', 'documents.view');

-- The types that existed as codes in the old check constraint.
insert into public.document_types (part, name_en, name_vi, sort_order) values
    ('church', 'Programme', 'Chương trình', 10),
    ('church', 'Appeal', 'Thư kêu gọi', 20),
    ('church', 'Letter', 'Thư', 30),
    ('church', 'Report', 'Báo cáo', 40),
    ('church', 'Other', 'Khác', 90),
    ('record', 'Meeting notes', 'Biên bản họp', 10),
    ('record', 'Department notes', 'Ghi chép ban ngành', 20),
    ('record', 'Cell group notes', 'Ghi chép nhóm nhỏ', 30),
    ('record', 'Other', 'Khác', 90);

alter table public.documents add column type_id uuid;
update public.documents d set type_id = (
    select t.id from public.document_types t
    where t.part = d.part and t.name_en = case d.category
        when 'program' then 'Programme' when 'appeal' then 'Appeal'
        when 'letter' then 'Letter' when 'report' then 'Report'
        when 'meeting_note' then 'Meeting notes'
        when 'department_note' then 'Department notes'
        when 'cell_group_note' then 'Cell group notes'
        else 'Other' end);
alter table public.documents alter column type_id set not null;
alter table public.documents
    add constraint documents_type_part foreign key (type_id, part)
    references public.document_types (id, part) on delete restrict;
alter table public.documents drop constraint documents_category;
alter table public.documents drop column category;

-- Insert and update grants named the old column.
revoke insert, update on public.documents from authenticated;
grant insert (id, part, type_id, title, description, document_date, group_id, file_path,
              file_name, file_size) on public.documents to authenticated;
grant update (part, type_id, title, description, document_date, group_id)
    on public.documents to authenticated;

-- PDF only.
alter table public.documents drop constraint documents_file_path_check;
alter table public.documents
    add constraint documents_file_path_pdf
    check (file_path ~ '^[0-9a-f-]{36}\.pdf$') not valid;
update storage.buckets set allowed_mime_types = array['application/pdf'] where id = 'documents';
