-- 004-members T005: pastoral notes (spec US7). Who visited whom, when, and what was said.
-- Readers: pastoral_notes.access for people in their scope (Pastoral Team and Deacons see
-- everyone, a Leader the people of their groups). Only the author edits; nobody deletes.
-- The audit trail records who, when and which row, never the text (plan D10).
-- See specs/004-members/plan.md sections 3.1, 3.3 and 3.4.

create table public.pastoral_notes (
    id uuid primary key default gen_random_uuid(),
    person_id uuid not null references public.people (id) on delete cascade,
    author_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
    visited_on date not null default current_date,
    body text not null check (char_length(btrim(body)) between 1 and 5000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index pastoral_notes_person_idx on public.pastoral_notes (person_id, visited_on desc);
create index pastoral_notes_author_idx on public.pastoral_notes (author_id);

create trigger set_updated_at before update on public.pastoral_notes
    for each row execute function public.set_updated_at();

-- A note stays with its person and its author.
create function public.guard_pastoral_note()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if new.person_id is distinct from old.person_id or new.author_id is distinct from old.author_id then
        raise exception 'A pastoral note cannot move to another person or author'
            using errcode = '42501';
    end if;
    return new;
end;
$$;
create trigger guard_pastoral_note before update on public.pastoral_notes
    for each row execute function public.guard_pastoral_note();

-- ---------------------------------------------------------------------------
-- Row level security (plan 3.4)
-- ---------------------------------------------------------------------------
alter table public.pastoral_notes enable row level security;

create policy "Carers see notes of people in scope"
    on public.pastoral_notes for select to authenticated
    using (
        (select public.has_permission('pastoral_notes.access'))
        and public.can_view_person(person_id)
    );
create policy "Carers add their own notes"
    on public.pastoral_notes for insert to authenticated
    with check (
        (select public.has_permission('pastoral_notes.access'))
        and public.can_view_person(person_id)
        and author_id = (select auth.uid())
    );
create policy "Authors edit their own notes"
    on public.pastoral_notes for update to authenticated
    using (
        (select public.has_permission('pastoral_notes.access'))
        and public.can_view_person(person_id)
        and author_id = (select auth.uid())
    )
    with check (
        (select public.has_permission('pastoral_notes.access'))
        and public.can_view_person(person_id)
        and author_id = (select auth.uid())
    );
-- No delete policy: notes are kept (erase_person removes them with the person, T006).

revoke all on public.pastoral_notes from anon, authenticated;
grant select, insert, update on public.pastoral_notes to authenticated;

-- ---------------------------------------------------------------------------
-- Audit without the text (plan D10)
-- ---------------------------------------------------------------------------
create function audit.log_pastoral_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    old_row jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'body' end;
    new_row jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'body' end;
begin
    -- An edit of the text alone is still logged (updated_at changes), without the text.
    insert into audit.log (actor_id, action, table_name, record_id, old_data, new_data)
    values (
        (select auth.uid()),
        lower(tg_op),
        'public.pastoral_notes',
        coalesce(new_row, old_row) ->> 'id',
        old_row,
        new_row
    );
    return null;
end;
$$;
comment on function audit.log_pastoral_note() is
    'Audit trigger for pastoral_notes: who, when and which row; never the body.';
revoke all on function audit.log_pastoral_note() from public, anon, authenticated;

create trigger audit after insert or update or delete on public.pastoral_notes
    for each row execute function audit.log_pastoral_note();
