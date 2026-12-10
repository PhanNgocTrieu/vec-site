-- 006-finance T002 (plan D15, spike S1): receipts and quotes in Storage.
--
--   * One private bucket, finance-files: PDF, JPG or PNG, at most 10 MB.
--   * Paths: transactions/<transaction id>/<uuid>.<ext>; expense requests add
--     expense-requests/<request id>/... in T004.
--   * Read: finance.view. Add: finance.record. Nobody updates or deletes a file (finance
--     records are never deleted, plan D4); a replaced receipt stays in the bucket.
--   * Files are opened through short-lived signed URLs made with the user's own session,
--     so these policies apply (no secret key).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('finance-files', 'finance-files', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png']);

create policy "Finance viewers read transaction files"
    on storage.objects for select to authenticated
    using (
        bucket_id = 'finance-files'
        and (storage.foldername(name))[1] = 'transactions'
        and (select public.has_permission('finance.view'))
    );
create policy "Recorders add transaction files"
    on storage.objects for insert to authenticated
    with check (
        bucket_id = 'finance-files'
        and (storage.foldername(name))[1] = 'transactions'
        and (select public.has_permission('finance.record'))
    );

-- The receipt of a transaction. The path must sit in the folder of this transaction.
alter table public.finance_transactions
    add column attachment_path text check (
        attachment_path ~ '^transactions/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png)$'
    );
alter table public.finance_transactions
    add constraint finance_transactions_attachment_folder check (
        attachment_path is null or split_part(attachment_path, '/', 2) = id::text
    );
grant update (attachment_path) on public.finance_transactions to authenticated;
