"use server";

import { z } from "zod";
import { requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { ministryFailure, type MinistryResult } from "@/lib/ministries/errors";
import {
    activitySchema,
    noteSchema,
    planSchema,
    taskSchema,
    taskStatusSchema,
    type ActivityInput,
    type PlanInput,
    type TaskInput,
    type TaskStatusInput,
} from "@/lib/validation/ministries";

const nullable = (v: string) => (v === "" ? null : v);

function planColumns(v: z.output<typeof planSchema>) {
    return {
        title: v.title,
        description: nullable(v.description),
        starts_on: v.startsOn,
        ends_on: v.endsOn,
        owner_id: nullable(v.ownerId),
        status: v.status,
    };
}

/** Adds a plan (009 US1). The database checks the group is one the user edits (D3). */
export async function createPlan(
    input: PlanInput,
): Promise<MinistryResult<{ id: string }>> {
    await requireActiveUser();
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("ministry_plans")
        .insert({ group_id: parsed.data.groupId, ...planColumns(parsed.data) })
        .select("id")
        .single();
    if (error) return ministryFailure(error.code, "Create plan");
    return { ok: true, id: data.id };
}

/** Saves a plan, unless someone else saved it meanwhile (version, D6). */
export async function updatePlan(
    id: string,
    version: number,
    input: PlanInput,
): Promise<MinistryResult> {
    await requireActiveUser();
    const parsed = planSchema.safeParse(input);
    if (!parsed.success || !z.uuid().safeParse(id).success)
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("ministry_plans")
        .update(planColumns(parsed.data))
        .eq("id", id)
        .eq("version", version)
        .select("id");
    if (error) return ministryFailure(error.code, "Update plan");
    if (!data.length) return { ok: false, error: "stale" };
    return { ok: true };
}

const isId = (v: string) => z.uuid().safeParse(v).success;

/** Adds an activity to a plan the user edits (009 US1). */
export async function createActivity(
    planId: string,
    input: ActivityInput,
): Promise<MinistryResult> {
    await requireActiveUser();
    const parsed = activitySchema.safeParse(input);
    if (!parsed.success || !isId(planId))
        return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.from("plan_activities").insert({
        plan_id: planId,
        title: parsed.data.title,
        due_on: nullable(parsed.data.dueOn),
    });
    if (error) return ministryFailure(error.code, "Create activity");
    return { ok: true };
}

export async function updateActivity(
    id: string,
    version: number,
    input: ActivityInput,
): Promise<MinistryResult> {
    await requireActiveUser();
    const parsed = activitySchema.safeParse(input);
    if (!parsed.success || !isId(id)) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_activities")
        .update({
            title: parsed.data.title,
            due_on: nullable(parsed.data.dueOn),
        })
        .eq("id", id)
        .eq("version", version)
        .select("id");
    if (error) return ministryFailure(error.code, "Update activity");
    if (!data.length) return { ok: false, error: "stale" };
    return { ok: true };
}

/** Removes an activity and its tasks (the page asks to confirm first). */
export async function deleteActivity(id: string): Promise<MinistryResult> {
    await requireActiveUser();
    if (!isId(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_activities")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return ministryFailure(error.code, "Delete activity");
    if (!data.length) return { ok: false, error: "notFound" };
    return { ok: true };
}

/** Makes the people a task is given to match `wanted` (D2: the database checks each). */
async function syncAssignees(
    supabase: Awaited<ReturnType<typeof createClient>>,
    taskId: string,
    wanted: readonly string[],
): Promise<MinistryResult> {
    const { data: current, error } = await supabase
        .from("plan_task_assignees")
        .select("profile_id")
        .eq("task_id", taskId);
    if (error) return ministryFailure(error.code, "Read assignees");
    const have = new Set(current.map((a) => a.profile_id));
    const remove = [...have].filter((p) => !wanted.includes(p));
    const add = wanted.filter((p) => !have.has(p));
    if (remove.length) {
        const { error: removeError } = await supabase
            .from("plan_task_assignees")
            .delete()
            .eq("task_id", taskId)
            .in("profile_id", remove);
        if (removeError)
            return ministryFailure(removeError.code, "Remove assignees");
    }
    if (add.length) {
        const { error: addError } = await supabase
            .from("plan_task_assignees")
            .insert(add.map((profile_id) => ({ task_id: taskId, profile_id })));
        if (addError) return ministryFailure(addError.code, "Add assignees");
    }
    return { ok: true };
}

/** Adds a task and gives it to admin users (009 US2). */
export async function createTask(input: TaskInput): Promise<MinistryResult> {
    await requireActiveUser();
    const parsed = taskSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    // plan_id is set from the activity by the database (D1); the type still asks for it.
    const { data: activity, error: readError } = await supabase
        .from("plan_activities")
        .select("plan_id")
        .eq("id", parsed.data.activityId)
        .maybeSingle();
    if (readError) return ministryFailure(readError.code, "Read activity");
    if (!activity) return { ok: false, error: "notFound" };
    const { data, error } = await supabase
        .from("plan_tasks")
        .insert({
            activity_id: parsed.data.activityId,
            plan_id: activity.plan_id,
            title: parsed.data.title,
            description: nullable(parsed.data.description),
            due_on: nullable(parsed.data.dueOn),
        })
        .select("id")
        .single();
    if (error) return ministryFailure(error.code, "Create task");
    return syncAssignees(supabase, data.id, parsed.data.assigneeIds);
}

/** Saves a task's name, description, date and people, unless it changed meanwhile. */
export async function updateTask(
    id: string,
    version: number,
    input: TaskInput,
): Promise<MinistryResult> {
    await requireActiveUser();
    const parsed = taskSchema.safeParse(input);
    if (!parsed.success || !isId(id)) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_tasks")
        .update({
            activity_id: parsed.data.activityId,
            title: parsed.data.title,
            description: nullable(parsed.data.description),
            due_on: nullable(parsed.data.dueOn),
        })
        .eq("id", id)
        .eq("version", version)
        .select("id");
    if (error) return ministryFailure(error.code, "Update task");
    if (!data.length) return { ok: false, error: "stale" };
    return syncAssignees(supabase, id, parsed.data.assigneeIds);
}

export async function deleteTask(id: string): Promise<MinistryResult> {
    await requireActiveUser();
    if (!isId(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("plan_tasks")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return ministryFailure(error.code, "Delete task");
    if (!data.length) return { ok: false, error: "notFound" };
    return { ok: true };
}

/**
 * Changes a task's status (the people given it and the editors, D5); "blocked" needs a
 * note, saved in the task's thread. Returns the new version.
 */
export async function setTaskStatus(
    id: string,
    version: number,
    input: TaskStatusInput,
): Promise<MinistryResult<{ version: number }>> {
    await requireActiveUser();
    const parsed = taskStatusSchema.safeParse(input);
    if (!parsed.success || !isId(id)) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_task_status", {
        p_task_id: id,
        p_status: parsed.data.status,
        p_version: version,
        p_note: parsed.data.note || undefined,
    });
    if (error) return ministryFailure(error.code, "Set task status");
    return { ok: true, version: data };
}

export type TaskNote = {
    id: string;
    authorName: string | null;
    mine: boolean;
    body: string;
    createdAt: string;
};

/** A task's problem notes, oldest first (009 US2). */
export async function taskNotes(
    id: string,
): Promise<MinistryResult<{ notes: TaskNote[] }>> {
    await requireActiveUser();
    if (!isId(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("task_note_thread", {
        p_task_id: id,
    });
    if (error) return ministryFailure(error.code, "Read task notes");
    return {
        ok: true,
        notes: data.map((n) => ({
            id: n.id,
            authorName: n.author_name,
            mine: n.mine,
            body: n.body,
            createdAt: n.created_at,
        })),
    };
}

export async function addTaskNote(
    id: string,
    body: string,
): Promise<MinistryResult> {
    await requireActiveUser();
    const parsed = noteSchema.safeParse({ body });
    if (!parsed.success || !isId(id)) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("add_task_note", {
        p_task_id: id,
        p_body: parsed.data.body,
    });
    if (error) return ministryFailure(error.code, "Add task note");
    return { ok: true };
}
