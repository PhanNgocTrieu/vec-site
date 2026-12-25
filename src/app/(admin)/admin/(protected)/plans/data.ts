import "server-only";

import { fromTimeInput } from "@/lib/events/time";
import type { createClient } from "@/lib/supabase/server";
import {
    planProgress,
    planStatus,
    type TaskStatus,
} from "@/lib/plans/progress";
import type { PlanInput } from "@/lib/validation/plans";
import { picName, picValue, type TaskView } from "./pic";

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

/** The tasks of a plan with their subtasks and PIC (RLS decides what the user may read). */
export async function taskViews(
    supabase: Supabase,
    planId: string,
    locale: string,
): Promise<TaskView[]> {
    const { data, error } = await supabase
        .from("plan_tasks")
        .select(
            "id, title, deadline, status, notes, pic_group_id, pic_person_id, pic_other, groups(name_en, name_vi), people(full_name, profile_id), plan_subtasks(id, title, assignee_id, status, people(full_name))",
        )
        .eq("plan_id", planId)
        .order("sort_order")
        .order("created_at")
        .order("sort_order", { referencedTable: "plan_subtasks" })
        .order("created_at", { referencedTable: "plan_subtasks" });
    if (error) throw error;
    return data.map((task) => ({
        id: task.id,
        title: task.title ?? "",
        deadline: task.deadline ?? "",
        status: task.status as TaskStatus,
        notes: task.notes ?? "",
        pic: picValue(task),
        picName: picName(task, locale),
        picProfileId: task.people?.profile_id ?? null,
        subtasks: task.plan_subtasks.map((s) => ({
            id: s.id,
            title: s.title ?? "",
            assigneeId: s.assignee_id ?? "",
            assigneeName: s.people?.full_name ?? null,
            status: s.status as TaskStatus,
        })),
    }));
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
        .select("plan_id, status")
        .in("plan_id", planIds);
    if (tasks.error) throw tasks.error;
    for (const id of planIds) {
        const own = tasks.data
            .filter((x) => x.plan_id === id)
            .map((x) => x.status);
        result.set(id, {
            progress: planProgress(own),
            status: planStatus(own),
        });
    }
    return result;
}
