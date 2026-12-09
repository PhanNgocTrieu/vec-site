-- 004-members T025: group comments (spec US12, plan D21).
-- Each group has one comment thread. Readers and writers:
--   * the lead and deputy of the group (my_group_role),
--   * Core Team for the ministries that report to them (groups.manage_reporting and the
--     group in managed_group_ids()),
--   * Head Unit and Core Team Leader (groups.comment_all).
-- Authors edit their own comments (the text only); nobody deletes. Comments may talk about
-- people, so the audit log keeps who, when and which row, never the text (as pastoral
-- notes, plan D10).

-- May the signed-in user read and write the comments of this group?
create function public.can_comment_group(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select coalesce(
        (select public.has_permission('groups.comment_all'))
        or public.my_group_role(p_group_id) is not null
        or ((select public.has_permission('groups.manage_reporting'))
            and p_group_id in (select public.managed_group_ids())),
        false);
$$;
comment on function public.can_comment_group(uuid) is
    'Whether the signed-in user reads and writes the comments of the group (004 US12, D21).';

create table public.group_comments (
    id uuid primary key default gen_random_uuid(),
    group_id uuid not null references public.groups (id) on delete cascade,
    author_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
    body text not null check (char_length(btrim(body)) between 1 and 2000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
comment on table public.group_comments is
    'Comments on a group (004 US12). Authors edit their own; nobody deletes.';
create index group_comments_group_idx on public.group_comments (group_id, created_at);
create index group_comments_author_idx on public.group_comments (author_id);

create trigger set_updated_at before update on public.group_comments
    for each row execute function public.set_updated_at();

alter table public.group_comments enable row level security;

create policy "Commenters read the comments of their groups"
    on public.group_comments for select to authenticated
    using (public.can_comment_group(group_id));
-- Not on archived groups: the thread is kept but closed.
create policy "Commenters write on their groups"
    on public.group_comments for insert to authenticated
    with check (
        author_id = (select auth.uid())
        and public.can_comment_group(group_id)
        and exists (select 1 from public.groups g
                    where g.id = group_id and g.archived_at is null)
    );
-- Someone who lost access to the group can no longer edit what they wrote there.
create policy "Authors edit their own comments"
    on public.group_comments for update to authenticated
    using (author_id = (select auth.uid()) and public.can_comment_group(group_id))
    with check (author_id = (select auth.uid()) and public.can_comment_group(group_id));
-- No delete policy and no delete grant: comments are kept.

revoke all on public.group_comments from public, anon, authenticated;
grant select, insert on public.group_comments to authenticated;
-- Only the text changes: a comment stays with its group and its author.
grant update (body) on public.group_comments to authenticated;

-- ---------------------------------------------------------------------------
-- Audit without the text
-- ---------------------------------------------------------------------------
create function audit.log_group_comment()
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
        'public.group_comments',
        coalesce(new_row, old_row) ->> 'id',
        old_row,
        new_row
    );
    return null;
end;
$$;
comment on function audit.log_group_comment() is
    'Audit trigger for group_comments: who, when and which row; never the body.';
revoke all on function audit.log_group_comment() from public, anon, authenticated;

create trigger audit after insert or update or delete on public.group_comments
    for each row execute function audit.log_group_comment();

-- ---------------------------------------------------------------------------
-- The thread with author names (other users' profiles are not readable through RLS).
-- ---------------------------------------------------------------------------
create function public.group_comment_thread(p_group_id uuid)
returns table (
    id uuid,
    author_name text,
    mine boolean,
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
    if not public.can_comment_group(p_group_id) then
        raise exception 'You cannot see the comments of this group' using errcode = '42501';
    end if;
    return query
        select c.id, a.full_name, c.author_id = (select auth.uid()), c.body, c.created_at,
               c.updated_at
        from public.group_comments c
        left join public.profiles a on a.id = c.author_id
        where c.group_id = p_group_id
        order by c.created_at, c.id;
end;
$$;
comment on function public.group_comment_thread(uuid) is
    'Comments of a group, oldest first, with author names, for those who may comment on it.';

revoke all on function public.can_comment_group(uuid) from public, anon;
revoke all on function public.group_comment_thread(uuid) from public, anon;
grant execute on function public.can_comment_group(uuid) to authenticated;
grant execute on function public.group_comment_thread(uuid) to authenticated;
