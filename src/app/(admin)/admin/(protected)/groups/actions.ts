"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import {
    groupRoleSchema,
    groupSchema,
    meetingColumns,
    type GroupInput,
    type GroupRole,
} from "@/lib/validation/group";
import { todayIso } from "@/lib/validation/person";

export type GroupActionError =
    | "invalid"
    | "notFound"
    | "forbidden"
    | "archived"
    | "hasMembers"
    | "hasHistory"
    | "failed";
export type GroupActionResult =
    { ok: true; id: string } | { ok: false; error: GroupActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): GroupActionResult {
    if (code === "23514" || code === "22023" || code === "22007")
        return { ok: false, error: "invalid" };
    if (code === "42501") return { ok: false, error: "forbidden" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

const columns = (v: z.output<typeof groupSchema>) => ({
    kind: v.kind,
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    description: v.description || null,
    ...meetingColumns(v),
});

/** Adds a ministry or small group (groups.manage). */
export async function createGroup(
    input: GroupInput,
): Promise<GroupActionResult> {
    await requirePermission("groups.manage");
    const parsed = groupSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .insert(columns(parsed.data))
        .select("id")
        .single();
    return error ? failure(error.code, "Add group") : { ok: true, id: data.id };
}

/**
 * Checks that the user may edit groups (groups.manage) and that the id is well formed.
 * RLS checks it again.
 */
async function editScope(
    groupId: string,
): Promise<
    | { ok: true; supabase: Awaited<ReturnType<typeof createClient>> }
    | { ok: false; result: GroupActionResult }
> {
    await requirePermission("groups.manage");
    if (!isUuid(groupId))
        return { ok: false, result: { ok: false, error: "notFound" } };
    return { ok: true, supabase: await createClient() };
}

/** Changes a group's kind, names, description or meeting time (groups.manage). */
export async function updateGroup(
    id: string,
    input: GroupInput,
): Promise<GroupActionResult> {
    const scope = await editScope(id);
    if (!scope.ok) return scope.result;
    const parsed = groupSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const { data, error } = await scope.supabase
        .from("groups")
        .update(columns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update group");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/**
 * Archives a group (no new members; its history stays) or uses it again. The database
 * refuses to archive a group that still has members (spec US5).
 */
export async function setGroupArchived(
    id: string,
    archived: boolean,
): Promise<GroupActionResult> {
    const scope = await editScope(id);
    if (!scope.ok) return scope.result;

    const { data, error } = await scope.supabase
        .from("groups")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id");
    if (error?.code === "23514") return { ok: false, error: "hasMembers" };
    if (error) return failure(error.code, "Archive group");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/**
 * Deletes a department or cell group that never had anyone, any event or any expense
 * request (Functions → Departments, spec 3.5). With history the database refuses
 * (foreign keys: restrict, 23503): archive it instead, so its history stays.
 */
export async function deleteGroup(id: string): Promise<GroupActionResult> {
    await requirePermission("groups.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .delete()
        .eq("id", id)
        .select("id");
    if (error?.code === "23503") return { ok: false, error: "hasHistory" };
    if (error) return failure(error.code, "Delete group");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** People matching a name, to add to a group (groups.manage). */
export async function findPeople(query: string): Promise<PersonChoice[]> {
    await requirePermission("groups.manage");
    return lookupPeople(await createClient(), query);
}

/**
 * Sets a person's role in a group from today (Vietnam time), or takes them out
 * (role null), keeping the history (change_group_role). A person may be in any number
 * of groups.
 */
export async function setGroupRole(
    groupId: string,
    personId: string,
    role: GroupRole | null,
): Promise<GroupActionResult> {
    const scope = await editScope(groupId);
    if (!scope.ok) return scope.result;
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    if (role !== null && !groupRoleSchema.safeParse(role).success)
        return { ok: false, error: "invalid" };

    const { supabase } = scope;
    const { data: group } = await supabase
        .from("groups")
        .select("archived_at")
        .eq("id", groupId)
        .maybeSingle();
    if (!group) return { ok: false, error: "notFound" };
    if (group.archived_at && role !== null)
        return { ok: false, error: "archived" };

    const { error } = await supabase.rpc("change_group_role", {
        p_group_id: groupId,
        p_person_id: personId,
        // The generated type says string, but the function takes null for "leave".
        p_role: role as string,
        p_on: todayIso(),
    });
    // 23503: the person does not exist.
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    return error
        ? failure(error.code, "Change group role")
        : { ok: true, id: groupId };
}
