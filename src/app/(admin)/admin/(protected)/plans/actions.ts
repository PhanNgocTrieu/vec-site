"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    frameTitleSchema,
    planSchema,
    programItemPatchSchema,
    subtaskSchema,
    taskProgressSchema,
    taskSchema,
    type PlanInput,
    type ProgramItemPatch,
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

/** Adds a program frame with its first blank row (plans.manage; RLS checks it again). */
export async function addProgramFrame(
    planId: string,
    title: string,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    const parsed = frameTitleSchema.safeParse(title);
    if (!parsed.success || !isUuid(planId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("add_program_frame", {
        p_plan: planId,
        p_title: parsed.data,
    });
    return error ? failure(error.code, "Add program frame") : { ok: true };
}

/** Renames a program frame (plans.manage). */
export async function renameProgramFrame(
    frameId: string,
    title: string,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    const parsed = frameTitleSchema.safeParse(title);
    if (!parsed.success || !isUuid(frameId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_frames")
        .update({ title: parsed.data })
        .eq("id", frameId)
        .select("id");
    if (error) return failure(error.code, "Rename program frame");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a program frame with its rows (plans.manage). */
export async function deleteProgramFrame(frameId: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(frameId)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_frames")
        .delete()
        .eq("id", frameId)
        .select("id");
    if (error) return failure(error.code, "Delete program frame");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Adds a blank row at the end of a frame (plans.manage). */
export async function addProgramItem(
    planId: string,
    frameId: string,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(planId) || !isUuid(frameId))
        return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase
        .from("plan_program_items")
        .insert({ plan_id: planId, frame_id: frameId });
    return error ? failure(error.code, "Add program item") : { ok: true };
}

/** Saves the cells of a row changed in the list (plans.manage). */
export async function saveProgramItem(
    id: string,
    patch: ProgramItemPatch,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = programItemPatchSchema.safeParse(patch);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const { startTime, endTime, title, details, pic, note } = parsed.data;
    // Only the cells sent are written; "" clears one.
    const cell = (v: string | undefined) =>
        v === undefined ? undefined : v || null;
    const picOf = (kind: "g" | "p") =>
        pic === undefined
            ? undefined
            : pic.startsWith(`${kind}:`)
              ? pic.slice(2)
              : null;
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_program_items")
        .update({
            start_time: cell(startTime),
            end_time: cell(endTime),
            title: cell(title),
            details: cell(details),
            note: cell(note),
            pic_group_id: picOf("g"),
            pic_person_id: picOf("p"),
        })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Save program item");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Moves a row one place up or down in its frame (plans.manage). */
export async function moveProgramItem(
    id: string,
    up: boolean,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("move_program_item", {
        p_item: id,
        p_up: Boolean(up),
    });
    if (error) return failure(error.code, "Move program item");
    return data ? { ok: true } : { ok: false, error: "notFound" };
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
