"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import {
    groupRoleSchema,
    groupSchema,
    type GroupInput,
    type GroupRole,
} from "@/lib/validation/group";
import { todayIso } from "@/lib/validation/person";

export type GroupActionError =
    "invalid" | "notFound" | "archived" | "hasMembers" | "failed";
export type GroupActionResult =
    { ok: true; id: string } | { ok: false; error: GroupActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): GroupActionResult {
    if (code === "23514" || code === "22023" || code === "22007")
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

const columns = (v: z.output<typeof groupSchema>) => ({
    kind: v.kind,
    name_en: v.nameEn || null,
    name_vi: v.nameVi || null,
    description: v.description || null,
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

/** Changes a group's kind, names or description (groups.manage). */
export async function updateGroup(
    id: string,
    input: GroupInput,
): Promise<GroupActionResult> {
    await requirePermission("groups.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = groupSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data, error } = await supabase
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
    await requirePermission("groups.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("groups")
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq("id", id)
        .select("id");
    if (error?.code === "23514") return { ok: false, error: "hasMembers" };
    if (error) return failure(error.code, "Archive group");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** People matching a name, to add to a group. */
export async function findPeople(query: string): Promise<PersonChoice[]> {
    await requirePermission("groups.manage");
    return lookupPeople(await createClient(), query);
}

/**
 * Sets a person's role in a group from today (Vietnam time), or takes them out
 * (role null), keeping the history (change_group_role, plan D8). A Leader's access
 * follows from the next page load.
 */
export async function setGroupRole(
    groupId: string,
    personId: string,
    role: GroupRole | null,
): Promise<GroupActionResult> {
    await requirePermission("groups.manage");
    if (!isUuid(groupId) || !isUuid(personId))
        return { ok: false, error: "notFound" };
    if (role !== null && !groupRoleSchema.safeParse(role).success)
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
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
