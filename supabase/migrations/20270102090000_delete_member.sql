-- Deleting a member (owner, 2026-12-27; spec decision 73, replaces the "inactive for a
-- year" rule of decision 24): whoever holds members.manage deletes any record, except one
-- linked to an admin account, which would leave the account without a person.
--
-- Groups, leader team places and milestones go with the person; tasks lose their PIC;
-- donations keep everything but the donor. The audit log keeps the deleted record.

alter policy "Member managers delete people" on public.people
    using ((select public.has_permission('members.manage')) and profile_id is null);

-- A voided entry never changes, except that a deleted donor is no longer named
-- (ON DELETE SET NULL). Security definer: "the person is gone" must not depend on what the
-- caller may read.
CREATE OR REPLACE FUNCTION public.finance_transactions_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    category_direction text;
begin
    if tg_op = 'UPDATE' and public.removing_user() then
        -- remove_user(): ON DELETE SET NULL clears who did it; nothing else changes.
        return new;
    end if;
    if tg_op = 'UPDATE' then
        if old.voided_at is not null
           and not (old.donor_person_id is not null and new.donor_person_id is null
                    and (to_jsonb(new) - array['donor_person_id', 'version', 'updated_at'])
                        = (to_jsonb(old) - array['donor_person_id', 'version', 'updated_at'])
                    and not exists (select 1 from public.people p
                                    where p.id = old.donor_person_id)) then
            raise exception 'A voided transaction cannot change' using errcode = '55000';
        end if;
        if not public.finance_internal() then
            if new.kind is distinct from old.kind then
                raise exception 'The kind of a transaction cannot change' using errcode = '22023';
            end if;
            if new.voided_at is distinct from old.voided_at
               or new.voided_by is distinct from old.voided_by
               or new.void_reason is distinct from old.void_reason then
                raise exception 'Void a transaction with void_transaction()' using errcode = '42501';
            end if;
        end if;
    else
        if not public.finance_internal() then
            if new.voided_at is not null then
                raise exception 'A new transaction cannot be voided' using errcode = '22023';
            end if;
        end if;
    end if;

    -- New references must be in use (archived ones stay valid on old rows).
    if tg_op = 'INSERT' or new.fund_id is distinct from old.fund_id then
        if exists (select 1 from public.funds f where f.id = new.fund_id and f.archived_at is not null) then
            raise exception 'This fund is archived' using errcode = '22023';
        end if;
    end if;
    if tg_op = 'INSERT' or new.account_id is distinct from old.account_id then
        if exists (select 1 from public.money_accounts a
                   where a.id = new.account_id and a.archived_at is not null) then
            raise exception 'This money account is archived' using errcode = '22023';
        end if;
    end if;
    if new.category_id is not null
       and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id
            or new.kind is distinct from old.kind) then
        select c.direction into category_direction
        from public.finance_categories c
        where c.id = new.category_id and c.archived_at is null;
        if category_direction is null then
            raise exception 'This category is archived' using errcode = '22023';
        end if;
        if category_direction <> new.kind then
            raise exception 'An % category cannot be used on an % transaction',
                category_direction, new.kind using errcode = '22023';
        end if;
    end if;
    return new;
end;
$function$;
