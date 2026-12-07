-- 004-members T006: erase a person on request (spec US8, plan D11, spike S3).
-- erase_person() deletes the person and everything about them (milestones, group
-- memberships, board terms, pastoral notes), deletes the audit rows about them, and leaves
-- one 'erase' row with no personal data. All in one transaction: everything or nothing.
--
-- The audit log stays append-only for everyone else: audit.prevent_change() lets a DELETE
-- through only while the transaction-local flag audit.erasing is on AND the delete runs as
-- the function owner. Anyone can set the flag with set_config(), but the API roles have no
-- DELETE privilege on audit.log, so the flag alone opens nothing (spike S3).

alter table audit.log drop constraint log_action_check;
alter table audit.log add constraint log_action_check
    check (action in ('insert', 'update', 'delete', 'erase'));

create or replace function audit.prevent_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op = 'DELETE'
       and current_setting('audit.erasing', true) = 'on'
       and current_user not in ('authenticated', 'anon', 'service_role') then
        return old;
    end if;
    raise exception 'The audit log cannot be changed or deleted'
        using errcode = '42501';
end;
$$;

create function public.erase_person(p_person_id uuid, p_typed_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    target public.people%rowtype;
    person_key text := p_person_id::text;
begin
    if not (select public.has_permission('members.erase')) then
        raise exception 'You cannot erase person records' using errcode = '42501';
    end if;

    select * into target from public.people p where p.id = p_person_id for update;
    if not found then
        raise exception 'Person not found' using errcode = 'P0002';
    end if;
    -- The typed name must match the record (spaces trimmed and collapsed, same Unicode form).
    if regexp_replace(btrim(normalize(coalesce(p_typed_name, ''), NFC)), '\s+', ' ', 'g')
       <> regexp_replace(btrim(normalize(target.full_name, NFC)), '\s+', ' ', 'g') then
        raise exception 'The typed name does not match' using errcode = '22023';
    end if;
    if target.profile_id is not null then
        raise exception 'Unlink the admin account before erasing this person'
            using errcode = '55000';
    end if;

    -- Cascades to milestones, group_members, board_terms and pastoral_notes; their audit
    -- triggers log the deletes, which the next step removes with everything else.
    delete from public.people p where p.id = p_person_id;

    perform set_config('audit.erasing', 'on', true);
    delete from audit.log l
    where (l.table_name = 'public.people' and l.record_id = person_key)
       or (l.table_name in ('public.milestones', 'public.group_members',
                            'public.board_terms', 'public.pastoral_notes')
           and person_key in (l.old_data ->> 'person_id', l.new_data ->> 'person_id'));
    perform set_config('audit.erasing', 'off', true);

    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values ((select auth.uid()), 'erase', 'public.people', person_key, null, null);
end;
$$;
comment on function public.erase_person(uuid, text) is
    'Erase a person on request (members.erase): data, related rows and their audit rows; '
    'leaves one erase row without personal data. Refused for a name mismatch or a linked account.';

revoke all on function public.erase_person(uuid, text) from public, anon;
grant execute on function public.erase_person(uuid, text) to authenticated;
