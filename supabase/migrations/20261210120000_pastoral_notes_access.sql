-- 004-members T014 (spec v1.5, plan D25): pastoral notes belong to the Head Unit, the Core
-- Team Leader and the Core Team only. Group leads and deputies (position leader) lose
-- pastoral_notes.access; they used to reach the notes about the members of their groups.
-- Everyone who keeps the permission also has members.view, so the person scope is
-- members.view. Visits by group leads are tracked in the Ministries feature instead.

delete from public.position_permissions
where position_code = 'leader' and permission_code = 'pastoral_notes.access';

drop policy "Carers see notes of people in scope" on public.pastoral_notes;
drop policy "Carers add their own notes" on public.pastoral_notes;
drop policy "Authors edit their own notes" on public.pastoral_notes;

create policy "Carers see notes"
    on public.pastoral_notes for select to authenticated
    using (
        (select public.has_permission('pastoral_notes.access'))
        and (select public.has_permission('members.view'))
    );
create policy "Carers add their own notes"
    on public.pastoral_notes for insert to authenticated
    with check (
        (select public.has_permission('pastoral_notes.access'))
        and (select public.has_permission('members.view'))
        and author_id = (select auth.uid())
    );
create policy "Authors edit their own notes"
    on public.pastoral_notes for update to authenticated
    using (
        (select public.has_permission('pastoral_notes.access'))
        and (select public.has_permission('members.view'))
        and author_id = (select auth.uid())
    )
    with check (
        (select public.has_permission('pastoral_notes.access'))
        and (select public.has_permission('members.view'))
        and author_id = (select auth.uid())
    );

-- The notes about one person with their authors' names (profiles are readable only by
-- user managers), newest visit first. Same rule as RLS: pastoral_notes.access and the
-- person in scope; anyone else gets 42501, never an empty list that would hint at a count.
create function public.pastoral_note_thread(p_person_id uuid)
returns table (
    id uuid,
    author_name text,
    mine boolean,
    visited_on date,
    body text,
    created_at timestamptz,
    updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
    if not coalesce(
        public.has_permission('pastoral_notes.access') and public.has_permission('members.view'),
        false
    ) then
        raise exception 'You cannot see the pastoral notes of this person' using errcode = '42501';
    end if;
    return query
        select n.id, a.full_name, n.author_id = (select auth.uid()), n.visited_on, n.body,
               n.created_at, n.updated_at
        from public.pastoral_notes n
        left join public.profiles a on a.id = n.author_id
        where n.person_id = p_person_id
        order by n.visited_on desc, n.created_at desc, n.id;
end;
$$;
comment on function public.pastoral_note_thread(uuid) is
    'Pastoral notes about a person, newest visit first, with author names, for those who '
    'may read them (plan D25: pastoral_notes.access and members.view).';
revoke all on function public.pastoral_note_thread(uuid) from public, anon;
grant execute on function public.pastoral_note_thread(uuid) to authenticated;
