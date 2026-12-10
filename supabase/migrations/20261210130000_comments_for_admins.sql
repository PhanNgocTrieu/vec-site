-- 004-members T029 (spec v1.4 US12, plan D26): the Secretary and the System admin read and
-- write every group's comments, like the Head Unit and the Core Team Leader. They manage
-- groups already; can_comment_group() reads groups.comment_all, so no rule changes.
insert into public.responsibility_permissions (responsibility_code, permission_code) values
    ('secretary', 'groups.comment_all'),
    ('system_admin', 'groups.comment_all');
