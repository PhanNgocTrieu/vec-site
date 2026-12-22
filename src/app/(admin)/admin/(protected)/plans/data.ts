import "server-only";

import { fromTimeInput } from "@/lib/events/time";
import type { createClient } from "@/lib/supabase/server";
import {
    planProgress,
    planStatus,
    taskProgress,
    type TaskStatus,
} from "@/lib/plans/progress";
import type { PlanInput } from "@/lib/validation/plans";
import type { TaskView } from "./Tasks";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PlanRow = {
    id: string;
    title: string;
    description: string | null;
    situation: string | null;
    goal: string | null;
    address: string | null;
    object: string | null;
    category_id: string | null;
    pic_id: string | null;
    starts_at: string;
    ends_at: string;
};

export const PLAN_COLUMNS =
    "id, title, description, situation, goal, address, object, category_id, pic_id, starts_at, ends_at";

export type Choice = { value: string; label: string };

/** The plan categories (Functions → Plan categories), in their order. */
export async function planCategories(
    supabase: Supabase,
    locale: string,
): Promise<Choice[]> {
    const { data, error } = await supabase
        .from("plan_categories")
        .select("id, name_en, name_vi")
        .order("sort_order")
        .order("name_en");
    if (error) throw error;
    return data.map((c) => ({
        value: c.id,
        label:
            (locale === "vi"
                ? c.name_vi || c.name_en
                : c.name_en || c.name_vi) ?? "",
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
    title: string;
    description: string;
    situation: string;
    goal: string;
    address: string;
    object: string;
    categoryId: string;
    picId: string;
    startsAt: string;
    endsAt: string;
}) {
    const nullable = (s: string) => (s === "" ? null : s);
    return {
        title: v.title,
        description: nullable(v.description),
        situation: nullable(v.situation),
        goal: nullable(v.goal),
        address: nullable(v.address),
        object: nullable(v.object),
        category_id: nullable(v.categoryId),
        pic_id: nullable(v.picId),
        starts_at: fromTimeInput(v.startsAt),
        ends_at: fromTimeInput(v.endsAt),
    };
}

export const EMPTY_PLAN: PlanInput = {
    title: "",
    description: "",
    situation: "",
    goal: "",
    address: "",
    object: "",
    categoryId: "",
    picId: "",
    startsAt: "",
    endsAt: "",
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
        .select(
            "id, title, description, deadline, pic_id, status, notes, sort_order, created_at",
        )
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
            description: task.description ?? "",
            deadline: task.deadline,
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

/** Progress (0-100 or null) and derived status of the given plans, from their tasks. */
export async function planStatuses(
    supabase: Supabase,
    planIds: string[],
): Promise<Map<string, { progress: number | null; status: TaskStatus }>> {
    const result = new Map<
        string,
        { progress: number | null; status: TaskStatus }
    >();
    if (!planIds.length) return result;
    const tasks = await supabase
        .from("plan_tasks")
        .select("id, plan_id, status")
        .in("plan_id", planIds);
    if (tasks.error) throw tasks.error;
    const ids = tasks.data.map((x) => x.id);
    const subs = ids.length
        ? await supabase
              .from("plan_subtasks")
              .select("task_id, done")
              .in("task_id", ids)
        : { data: [], error: null };
    if (subs.error) throw subs.error;
    for (const id of planIds) {
        const progress = planProgress(
            tasks.data
                .filter((x) => x.plan_id === id)
                .map((x) =>
                    taskProgress(
                        x.status,
                        subs.data
                            .filter((s) => s.task_id === x.id)
                            .map((s) => s.done),
                    ),
                ),
        );
        result.set(id, { progress, status: planStatus(progress) });
    }
    return result;
}
