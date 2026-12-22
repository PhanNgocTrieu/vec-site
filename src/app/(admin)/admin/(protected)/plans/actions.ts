"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    planSchema,
    programItemSchema,
    subtaskSchema,
    taskProgressSchema,
    taskSchema,
    type PlanInput,
    type ProgramItemInput,
    type SubtaskInput,
    type TaskInput,
    type TaskProgressInput,
} from "@/lib/validation/plans";
import { planColumns } from "./data";

export type PlanError = "forbidden" | "invalid" | "notFound" | "failed";
export type PlanResult<T = object> =
    ({ ok: true } & T) | { ok: false; error: PlanError };

const taskColumns = (v: {
    title: string;
    description: string;
    deadline: string;
    picId: string;
}) => ({
    title: v.title,
    description: v.description || null,
    deadline: v.deadline || null,
    pic_id: v.picId || null,
});

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): { ok: false; error: PlanError } {
    if (code === "42501") return { ok: false, error: "forbidden" };
    if (["22023", "23503", "23514", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a plan (plans.manage; RLS checks it again). */
export async function createPlan(
    input: PlanInput,
): Promise<PlanResult<{ id: string }>> {
    await requirePermission("plans.manage");
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plans")
        .insert(planColumns(parsed.data))
        .select("id")
        .single();
    if (error) return failure(error.code, "Create plan");
    return { ok: true, id: data.id };
}

/** Changes a plan (plans.manage). */
export async function updatePlan(
    id: string,
    input: PlanInput,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plans")
        .update(planColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update plan");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a plan with its tasks and subtasks (plans.manage). */
export async function deletePlan(id: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plans")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete plan");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Adds a task (PIC and deadline optional) to a plan (plans.manage). */
export async function createTask(
    planId: string,
    input: TaskInput,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    const parsed = taskSchema.safeParse(input);
    if (!parsed.success || !isUuid(planId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.from("plan_tasks").insert({
        plan_id: planId,
        ...taskColumns(parsed.data),
    });
    return error ? failure(error.code, "Create task") : { ok: true };
}

/** Changes a task's title or PIC (plans.manage). */
export async function updateTask(
    taskId: string,
    input: TaskInput,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    const parsed = taskSchema.safeParse(input);
    if (!parsed.success || !isUuid(taskId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_tasks")
        .update(taskColumns(parsed.data))
        .eq("id", taskId)
        .select("id");
    if (error) return failure(error.code, "Update task");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a task and its subtasks (plans.manage). */
export async function deleteTask(taskId: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(taskId)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_tasks")
        .delete()
        .eq("id", taskId)
        .select("id");
    if (error) return failure(error.code, "Delete task");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Saves a task's status and notes: its PIC or a plan manager (the database function checks
 * who calls). The status counts only while the task has no subtasks.
 */
export async function saveTaskProgress(
    taskId: string,
    input: TaskProgressInput,
): Promise<PlanResult> {
    await requirePermission("plans.view");
    const parsed = taskProgressSchema.safeParse(input);
    if (!parsed.success || !isUuid(taskId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("update_my_task", {
        p_task: taskId,
        p_status: parsed.data.status,
        p_notes: parsed.data.notes,
    });
    if (error) return failure(error.code, "Save task progress");
    return data ? { ok: true } : { ok: false, error: "notFound" };
}

/** Adds a subtask: the task's PIC or a plan manager (RLS decides). */
export async function createSubtask(
    taskId: string,
    input: SubtaskInput,
): Promise<PlanResult> {
    await requirePermission("plans.view");
    const parsed = subtaskSchema.safeParse(input);
    if (!parsed.success || !isUuid(taskId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.from("plan_subtasks").insert({
        task_id: taskId,
        title: parsed.data.title,
        assignee_id: parsed.data.assigneeId || null,
    });
    return error ? failure(error.code, "Create subtask") : { ok: true };
}

/** Changes a subtask's title or assignee (the task's PIC or a plan manager). */
export async function updateSubtask(
    subtaskId: string,
    input: SubtaskInput,
): Promise<PlanResult> {
    await requirePermission("plans.view");
    const parsed = subtaskSchema.safeParse(input);
    if (!parsed.success || !isUuid(subtaskId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_subtasks")
        .update({
            title: parsed.data.title,
            assignee_id: parsed.data.assigneeId || null,
        })
        .eq("id", subtaskId)
        .select("id");
    if (error) return failure(error.code, "Update subtask");
    // RLS hides rows the caller may not change: nothing updated means not allowed.
    return data.length ? { ok: true } : { ok: false, error: "forbidden" };
}

/** Ticks or unticks a subtask (the task's PIC or a plan manager). */
export async function setSubtaskDone(
    subtaskId: string,
    done: boolean,
): Promise<PlanResult> {
    await requirePermission("plans.view");
    if (!isUuid(subtaskId)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_subtasks")
        .update({ done: Boolean(done) })
        .eq("id", subtaskId)
        .select("id");
    if (error) return failure(error.code, "Tick subtask");
    return data.length ? { ok: true } : { ok: false, error: "forbidden" };
}

/** Deletes a subtask (the task's PIC or a plan manager). */
export async function deleteSubtask(subtaskId: string): Promise<PlanResult> {
    await requirePermission("plans.view");
    if (!isUuid(subtaskId)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_subtasks")
        .delete()
        .eq("id", subtaskId)
        .select("id");
    if (error) return failure(error.code, "Delete subtask");
    return data.length ? { ok: true } : { ok: false, error: "forbidden" };
}

/** Adds a row to a program's frame (id null) or changes one (plans.manage). */
export async function saveProgramItem(
    planId: string,
    id: string | null,
    input: ProgramItemInput,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(planId) || (id !== null && !isUuid(id)))
        return { ok: false, error: "notFound" };
    const parsed = programItemSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    const row = {
        slot_date: v.slotDate || null,
        start_time: v.startTime,
        end_time: v.endTime || null,
        title: v.title,
        details: v.details || null,
        pic_id: v.picId || null,
        note: v.note || null,
    };
    const supabase = await createClient();
    if (id === null) {
        const { error } = await supabase
            .from("plan_program_items")
            .insert({ ...row, plan_id: planId });
        return error ? failure(error.code, "Add program item") : { ok: true };
    }
    const { data, error } = await supabase
        .from("plan_program_items")
        .update(row)
        .eq("id", id)
        .eq("plan_id", planId)
        .select("id");
    if (error) return failure(error.code, "Save program item");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a row of a program's frame (plans.manage). */
export async function deleteProgramItem(id: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_program_items")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Delete program item");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}
