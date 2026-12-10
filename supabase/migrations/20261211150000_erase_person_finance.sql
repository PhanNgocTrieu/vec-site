-- 006-finance T005 (plan D13): erasing a person on request (004 erase_person) also covers
-- finance. Their gifts stay with every amount, but anonymous; the audit rows of those gifts
-- drop donor_person_id from their before and after data.
--
-- audit.prevent_change() lets that UPDATE through under the same rule as the DELETE it
-- already allows: only while audit.erasing is on AND as the function owner. The API roles
-- have no UPDATE privilege on audit.log, so the flag alone opens nothing.

create or replace function audit.prevent_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op in ('DELETE', 'UPDATE')
       and current_setting('audit.erasing', true) = 'on'
       and current_user not in ('authenticated', 'anon', 'service_role') then
        return case when tg_op = 'DELETE' then old else new end;
    end if;
    raise exception 'The audit log cannot be changed or deleted'
        using errcode = '42501';
end;
$$;

create or replace function public.erase_person(p_person_id uuid, p_typed_name text)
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

    -- Gifts on the ledger become anonymous (donor_person_id set null, allowed even in a
    -- closed month). Cascades to milestones, group_members, board_terms, pastoral_notes and
    -- member_change_requests; their audit triggers log the deletes, which the next step
    -- removes with everything else.
    delete from public.people p where p.id = p_person_id;

    perform set_config('audit.erasing', 'on', true);
    delete from audit.log l
    where (l.table_name = 'public.people' and l.record_id = person_key)
       or (l.table_name in ('public.milestones', 'public.group_members',
                            'public.board_terms', 'public.pastoral_notes',
                            'public.member_change_requests')
           and person_key in (l.old_data ->> 'person_id', l.new_data ->> 'person_id'));
    -- Finance (006 D13): the person's gifts stay, anonymous (people -> set null above); the
    -- audit rows of those gifts keep their amounts but lose the donor.
    update audit.log l
    set old_data = case when l.old_data ->> 'donor_person_id' = person_key
                        then l.old_data - 'donor_person_id' else l.old_data end,
        new_data = case when l.new_data ->> 'donor_person_id' = person_key
                        then l.new_data - 'donor_person_id' else l.new_data end
    where l.table_name = 'public.finance_transactions'
      and person_key in (l.old_data ->> 'donor_person_id', l.new_data ->> 'donor_person_id');
    perform set_config('audit.erasing', 'off', true);

    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values ((select auth.uid()), 'erase', 'public.people', person_key, null, null);
end;
$$;
