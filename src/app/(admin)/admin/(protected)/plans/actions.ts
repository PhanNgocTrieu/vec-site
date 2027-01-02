"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { TASK_STATUSES, type TaskStatus } from "@/lib/plans/progress";
import { createClient } from "@/lib/supabase/server";
import {
    frameTitleSchema,
    planSchema,
    programItemPatchSchema,
    picColumns,
    subtaskPatchSchema,
    taskPatchSchema,
    taskProgressSchema,
    type PlanInput,
    type ProgramItemPatch,
    type SubtaskPatch,
    type TaskPatch,
    type TaskProgressInput,
} from "@/lib/validation/plans";
import { planColumns } from "./data";

export type PlanError =
    "forbidden" | "invalid" | "notFound" | "locked" | "failed";
export type PlanResult<T = object> =
    ({ ok: true } & T) | { ok: false; error: PlanError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): { ok: false; error: PlanError } {
    if (code === "42501") return { ok: false, error: "forbidden" };
    // The program is done (trigger guard_done_plan).
    if (code === "55000") return { ok: false, error: "locked" };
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

/** Sets a plan's status (plans.manage); done locks it, another status opens it again. */
export async function setPlanStatus(
    id: string,
    status: TaskStatus,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id) || !TASK_STATUSES.includes(status))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    // One already in this status is left alone (a done plan takes no other update).
    const { data, error } = await supabase
        .from("plans")
        .update({ status })
        .eq("id", id)
        .neq("status", status)
        .select("id");
    if (error) return failure(error.code, "Set plan status");
    if (data.length) return { ok: true };
    const same = await supabase
        .from("plans")
        .select("id")
        .eq("id", id)
        .maybeSingle();
    return same.data ? { ok: true } : { ok: false, error: "notFound" };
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

/** A cell as written: left alone when not sent, null when emptied. */
const cell = (v: string | undefined) =>
    v === undefined ? undefined : v || null;

/** Adds a blank task at the end of a plan (plans.manage). */
export async function addTask(planId: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(planId)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase
        .from("plan_tasks")
        .insert({ plan_id: planId });
    return error ? failure(error.code, "Add task") : { ok: true };
}

/** Saves the title, deadline or PIC of a task (plans.manage). */
export async function saveTask(
    taskId: string,
    patch: TaskPatch,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    const parsed = taskPatchSchema.safeParse(patch);
    if (!parsed.success || !isUuid(taskId))
        return { ok: false, error: "invalid" };
    const { title, deadline, pic } = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_tasks")
        .update({
            title: cell(title),
            deadline: cell(deadline),
            ...(pic === undefined ? {} : picColumns(pic)),
        })
        .eq("id", taskId)
        .select("id");
    if (error) return failure(error.code, "Save task");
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
 * Saves a task's status or notes: its PIC or a plan manager (the database function checks
 * who calls).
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
    // Null leaves the value as it is (the generated types do not say so).
    const { data, error } = await supabase.rpc("update_my_task", {
        p_task: taskId,
        p_status: (parsed.data.status ?? null) as string,
        p_notes: (parsed.data.notes ?? null) as string,
    });
    if (error) return failure(error.code, "Save task progress");
    return data ? { ok: true } : { ok: false, error: "notFound" };
}

/** Adds a blank subtask: the task's PIC or a plan manager (RLS decides). */
export async function addSubtask(taskId: string): Promise<PlanResult> {
    await requirePermission("plans.view");
    if (!isUuid(taskId)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase
        .from("plan_subtasks")
        .insert({ task_id: taskId });
    return error ? failure(error.code, "Add subtask") : { ok: true };
}

/** Saves cells of a subtask (the task's PIC or a plan manager). */
export async function saveSubtask(
    subtaskId: string,
    patch: SubtaskPatch,
): Promise<PlanResult> {
    await requirePermission("plans.view");
    const parsed = subtaskPatchSchema.safeParse(patch);
    if (!parsed.success || !isUuid(subtaskId))
        return { ok: false, error: "invalid" };
    const { title, assigneeId, status } = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_subtasks")
        .update({
            title: cell(title),
            assignee_id: cell(assigneeId),
            status,
        })
        .eq("id", subtaskId)
        .select("id");
    if (error) return failure(error.code, "Save subtask");
    // RLS hides rows the caller may not change: nothing updated means not allowed.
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
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_program_items")
        .update({
            start_time: cell(startTime),
            end_time: cell(endTime),
            title: cell(title),
            details: cell(details),
            note: cell(note),
            ...(pic === undefined ? {} : picColumns(pic)),
        })
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Save program item");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** A row function of the database (plans.manage); false means the row is not there. */
async function rowResult(
    call: PromiseLike<{
        data: boolean | null;
        error: { code: string } | null;
    }>,
    context: string,
): Promise<PlanResult> {
    const { data, error } = await call;
    if (error) return failure(error.code, context);
    return data ? { ok: true } : { ok: false, error: "notFound" };
}

/**
 * Moves a row one place up or down (plans.manage): inside its time slot when it shares one,
 * else (or with `slot`) the whole slot.
 */
export async function moveProgramItem(
    id: string,
    up: boolean,
    slot = false,
): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    return rowResult(
        supabase.rpc("move_program_item", {
            p_item: id,
            p_up: Boolean(up),
            p_slot: Boolean(slot),
        }),
        "Move program item",
    );
}

/** Adds a blank row at the end of the time slot of a row (plans.manage). */
export async function addProgramItemInSlot(id: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    return rowResult(
        supabase.rpc("add_program_item_in_slot", { p_item: id }),
        "Add program item in slot",
    );
}

/** Deletes a row of a program's frame (plans.manage). */
export async function deleteProgramItem(id: string): Promise<PlanResult> {
    await requirePermission("plans.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    return rowResult(
        supabase.rpc("delete_program_item", { p_item: id }),
        "Delete program item",
    );
}
