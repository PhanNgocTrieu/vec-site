import "server-only";

import { fromTimeInput } from "@/lib/events/time";
import type { createClient } from "@/lib/supabase/server";
import { taskProgress, type TaskStatus } from "@/lib/plans/progress";
import type { PlanInput } from "@/lib/validation/plans";
import type { TaskView } from "./Tasks";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PlanRow = {
    id: string;
    title_en: string | null;
    title_vi: string | null;
    description_en: string | null;
    description_vi: string | null;
    location: string | null;
    starts_at: string;
    ends_at: string;
    group_id: string | null;
};

export const PLAN_COLUMNS =
    "id, title_en, title_vi, description_en, description_vi, location, starts_at, ends_at, group_id";

export const planTitle = (
    p: { title_en: string | null; title_vi: string | null },
    locale: string,
) =>
    (locale === "vi" ? p.title_vi || p.title_en : p.title_en || p.title_vi) ??
    "";

export type Choice = { value: string; label: string };

/** Departments and cell groups in use, for "who the plan is for". */
export async function planGroups(
    supabase: Supabase,
    locale: string,
): Promise<Choice[]> {
    const { data, error } = await supabase
        .from("groups")
        .select("id, name_en, name_vi")
        .is("archived_at", null)
        .order("name_en");
    if (error) throw error;
    return data.map((g) => ({
        value: g.id,
        label:
            (locale === "vi"
                ? g.name_vi || g.name_en
                : g.name_en || g.name_vi) ?? "",
    }));
}

/** The admin users who can be in charge of a task, by name. */
export async function picChoices(supabase: Supabase): Promise<Choice[]> {
    const { data, error } = await supabase.rpc("plan_pic_choices");
    if (error) throw error;
    return data.map((p) => ({ value: p.id, label: p.full_name }));
}

/** Active church members, for the person a subtask is given to. */
export async function memberChoices(supabase: Supabase): Promise<Choice[]> {
    const { data, error } = await supabase
        .from("people")
        .select("id, full_name")
        .eq("activity", "active")
        .order("full_name");
    if (error) throw error;
    return data.map((p) => ({ value: p.id, label: p.full_name }));
}

/** Plan columns from a validated form (times are Vietnam time). */
export function planColumns(v: {
    titleEn: string;
    titleVi: string;
    descriptionEn: string;
    descriptionVi: string;
    location: string;
    startsAt: string;
    endsAt: string;
    groupId: string;
}) {
    const nullable = (s: string) => (s === "" ? null : s);
    return {
        title_en: nullable(v.titleEn),
        title_vi: nullable(v.titleVi),
        description_en: nullable(v.descriptionEn),
        description_vi: nullable(v.descriptionVi),
        location: nullable(v.location),
        starts_at: fromTimeInput(v.startsAt),
        ends_at: fromTimeInput(v.endsAt),
        group_id: nullable(v.groupId),
    };
}

export const EMPTY_PLAN: PlanInput = {
    titleEn: "",
    titleVi: "",
    descriptionEn: "",
    descriptionVi: "",
    location: "",
    startsAt: "",
    endsAt: "",
    groupId: "",
};

/**
 * The tasks of a plan (or one task) with their subtasks, PIC and progress. RLS decides what
 * the user may read; the same loader serves the plan page and the task page.
 */
export async function taskViews(
    supabase: Supabase,
    planId: string,
    taskId?: string,
): Promise<TaskView[]> {
    let query = supabase
        .from("plan_tasks")
        .select("id, title, pic_id, status, notes, sort_order, created_at")
        .eq("plan_id", planId)
        .order("sort_order")
        .order("created_at");
    if (taskId) query = query.eq("id", taskId);
    const [tasks, pics, members] = await Promise.all([
        query,
        picChoices(supabase),
        memberChoices(supabase),
    ]);
    if (tasks.error) throw tasks.error;

    const ids = tasks.data.map((x) => x.id);
    const subs = ids.length
        ? await supabase
              .from("plan_subtasks")
              .select(
                  "id, task_id, title, assignee_id, done, sort_order, created_at",
              )
              .in("task_id", ids)
              .order("sort_order")
              .order("created_at")
        : { data: [], error: null };
    if (subs.error) throw subs.error;

    const picName = new Map(pics.map((p) => [p.value, p.label]));
    const memberName = new Map(members.map((m) => [m.value, m.label]));
    return tasks.data.map((task) => {
        const own = subs.data.filter((s) => s.task_id === task.id);
        return {
            id: task.id,
            title: task.title,
            picId: task.pic_id,
            picName: task.pic_id ? (picName.get(task.pic_id) ?? null) : null,
            status: task.status as TaskStatus,
            notes: task.notes ?? "",
            progress: taskProgress(
                task.status,
                own.map((s) => s.done),
            ),
            subtasks: own.map((s) => ({
                id: s.id,
                title: s.title,
                assigneeId: s.assignee_id,
                assigneeName: s.assignee_id
                    ? (memberName.get(s.assignee_id) ?? null)
                    : null,
                done: s.done,
            })),
        };
    });
}
