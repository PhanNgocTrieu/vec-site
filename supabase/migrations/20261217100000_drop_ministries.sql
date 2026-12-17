-- Drop 009-ministries: plans, activities, tasks, task notes, visits and "My work"
-- (spec-structure.md section 9: features not kept in the admin restructuring are deleted).
-- Production holds no real data in these tables. audit.log is append-only, so its old rows
-- about these tables stay; only the rule saying who may read them goes.

delete from audit.table_permissions
 where table_name in ('public.ministry_plans', 'public.plan_activities', 'public.plan_tasks',
                      'public.plan_task_assignees', 'public.plan_task_notes', 'public.visits');

drop table if exists public.plan_task_notes cascade;
drop table if exists public.plan_task_assignees cascade;
drop table if exists public.plan_tasks cascade;
drop table if exists public.plan_activities cascade;
drop table if exists public.ministry_plans cascade;
drop table if exists public.visits cascade;

-- Every function these migrations created, whatever its arguments.
do $$
declare
    fn regprocedure;
begin
    for fn in
        select p.oid::regprocedure
          from pg_proc p
          join pg_namespace n on n.oid = p.pronamespace
         where (n.nspname = 'public' and p.proname in (
                    'my_work', 'my_overdue_count',
                    'visit_person_ids', 'visits_before_write', 'visit_list', 'visit_overview',
                    'visit_candidates', 'is_admin_profile',
                    'plan_group_ids', 'my_plan_ids', 'visible_plan_ids', 'plan_group_plan_ids',
                    'can_edit_plan', 'can_view_plan', 'plan_group_is_open',
                    'ministry_plans_before_write', 'plan_activities_before_write',
                    'plan_tasks_before_write', 'plan_task_assignees_before_write',
                    'is_task_assignee', 'insert_task_note', 'add_task_note', 'set_task_status',
                    'assignee_not_responsible', 'plan_overview', 'plan_task_list',
                    'task_note_thread', 'plan_progress', 'plan_calendar', 'plan_groups',
                    'assignable_profiles'))
            or (n.nspname = 'audit' and p.proname = 'log_plan_task_note')
    loop
        execute format('drop function %s', fn);
    end loop;
end;
$$;

delete from public.position_permissions
 where permission_code in ('ministries.manage_all', 'ministries.manage_reporting',
                           'visits.manage_all', 'visits.manage_reporting');
delete from public.responsibility_permissions
 where permission_code in ('ministries.manage_all', 'ministries.manage_reporting',
                           'visits.manage_all', 'visits.manage_reporting');
delete from public.permissions
 where code in ('ministries.manage_all', 'ministries.manage_reporting',
                'visits.manage_all', 'visits.manage_reporting');
