"use server";

import { z } from "zod";
import {
    can,
    requireAnyPermission,
    requirePermission,
} from "@/lib/auth/permissions";
import { GROUP_EDIT_PERMISSIONS } from "@/lib/members/access";
import { parseGroupLimit, type GroupLimit } from "@/lib/members/group-limits";
import type { ScheduleConflict } from "@/lib/members/group-schedule";
import { scheduleConflicts } from "@/lib/members/schedule-conflicts";
import { canEditGroup } from "@/lib/members/group-scope";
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
    | "limit"
    | "scheduleConflict"
    | "failed";
export type GroupActionResult =
    | { ok: true; id: string }
    // limit: the group limit the change would break (plan D33); conflicts: departments
    // meeting at the same time, a warning the user may confirm (plan D34).
    | {
          ok: false;
          error: GroupActionError;
          limit?: GroupLimit;
          conflicts?: ScheduleConflict[];
      };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(code: string | undefined, context: string): GroupActionResult {
    if (code === "23514" || code === "22023" || code === "22007")
        return { ok: false, error: "invalid" };
    // The database's own scope check (managed_group_ids, guard_group_scope).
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
 * Checks that the user may edit this group (plan D17): every group with groups.manage,
 * the ministries reporting to them with groups.manage_reporting. RLS checks it again.
 */
async function editScope(groupId: string): Promise<
    | {
          ok: true;
          supabase: Awaited<ReturnType<typeof createClient>>;
          all: boolean;
      }
    | { ok: false; result: GroupActionResult }
> {
    const user = await requireAnyPermission(GROUP_EDIT_PERMISSIONS);
    if (!isUuid(groupId))
        return { ok: false, result: { ok: false, error: "notFound" } };
    const supabase = await createClient();
    if (!(await canEditGroup(supabase, groupId)))
        return { ok: false, result: { ok: false, error: "forbidden" } };
    return { ok: true, supabase, all: can(user, "groups.manage") };
}

/**
 * Changes a group's names or description, and its kind with groups.manage (Core Team
 * cannot move a group between kinds: guard_group_scope).
 */
export async function updateGroup(
    id: string,
    input: GroupInput,
): Promise<GroupActionResult> {
    const scope = await editScope(id);
    if (!scope.ok) return scope.result;
    const parsed = groupSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const { kind, ...rest } = columns(parsed.data);
    const { data, error } = await scope.supabase
        .from("groups")
        .update(scope.all ? { kind, ...rest } : rest)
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

/** People matching a name, to add to a group (anyone who edits some group). */
export async function findPeople(query: string): Promise<PersonChoice[]> {
    await requireAnyPermission(GROUP_EDIT_PERMISSIONS);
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
    // The user saw the same-time warning and adds them anyway (plan D34).
    confirmed = false,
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
    if (role !== null && !confirmed) {
        const conflicts = await scheduleConflicts(supabase, personId, groupId);
        if (conflicts.length)
            return { ok: false, error: "scheduleConflict", conflicts };
    }

    const { error } = await supabase.rpc("change_group_role", {
        p_group_id: groupId,
        p_person_id: personId,
        // The generated type says string, but the function takes null for "leave".
        p_role: role as string,
        p_on: todayIso(),
    });
    // 23503: the person does not exist.
    if (error?.code === "23503") return { ok: false, error: "notFound" };
    const limit = parseGroupLimit(error);
    if (limit) return { ok: false, error: "limit", limit };
    return error
        ? failure(error.code, "Change group role")
        : { ok: true, id: groupId };
}
