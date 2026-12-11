"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { parseGroupLimit, type GroupLimit } from "@/lib/members/group-limits";
import type { ScheduleConflict } from "@/lib/members/group-schedule";
import { scheduleConflicts } from "@/lib/members/schedule-conflicts";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/validation/person";

export type MyGroupActionError =
    | "notFound"
    | "forbidden"
    | "alreadyIn"
    | "limit"
    | "scheduleConflict"
    | "failed";
export type MyGroupActionResult =
    | { ok: true }
    // limit: the group limit the change would break (plan D33); conflicts: departments
    // meeting at the same time, a warning the lead may confirm (plan D34).
    | {
          ok: false;
          error: MyGroupActionError;
          limit?: GroupLimit;
          conflicts?: ScheduleConflict[];
      };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/**
 * The caller must be the current lead of this group (plan D19). change_group_role checks
 * it again in the database, and lets a lead touch plain members only.
 */
async function leadOf(groupId: string) {
    await requirePermission("my_groups.access");
    if (!isUuid(groupId)) return null;
    const supabase = await createClient();
    const { data: role, error } = await supabase.rpc("my_group_role", {
        p_group_id: groupId,
    });
    if (error) throw error;
    return role === "lead" ? supabase : null;
}

function failure(
    code: string | undefined,
    context: string,
): MyGroupActionResult {
    if (code === "42501") return { ok: false, error: "forbidden" };
    // 23503: the person does not exist.
    if (code === "23503") return { ok: false, error: "notFound" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** People in the church list matching a name (members.lookup: name and household only). */
export async function findPeopleForMyGroup(
    query: string,
): Promise<PersonChoice[]> {
    await requirePermission("my_groups.access");
    return lookupPeople(await createClient(), query);
}

/** A group lead adds someone to their group as a member, from today (Vietnam time). */
export async function addToMyGroup(
    groupId: string,
    personId: string,
    // The lead saw the same-time warning and adds them anyway (plan D34).
    confirmed = false,
): Promise<MyGroupActionResult> {
    const supabase = await leadOf(groupId);
    if (!supabase) return { ok: false, error: "forbidden" };
    if (!isUuid(personId)) return { ok: false, error: "notFound" };

    // Someone already in the group keeps their role: a lead cannot change it.
    const { data: current, error: readError } = await supabase
        .from("group_members")
        .select("person_id")
        .eq("group_id", groupId)
        .eq("person_id", personId)
        .is("ended_on", null);
    if (readError) return failure(readError.code, "Read group member");
    if (current.length) return { ok: false, error: "alreadyIn" };
    if (!confirmed) {
        const conflicts = await scheduleConflicts(supabase, personId, groupId);
        if (conflicts.length)
            return { ok: false, error: "scheduleConflict", conflicts };
    }

    const { error } = await supabase.rpc("change_group_role", {
        p_group_id: groupId,
        p_person_id: personId,
        p_role: "member",
        p_on: todayIso(),
    });
    const limit = parseGroupLimit(error);
    if (limit) return { ok: false, error: "limit", limit };
    return error ? failure(error.code, "Add to my group") : { ok: true };
}

/** A group lead takes a plain member out of their group from today; history is kept. */
export async function removeFromMyGroup(
    groupId: string,
    personId: string,
): Promise<MyGroupActionResult> {
    const supabase = await leadOf(groupId);
    if (!supabase) return { ok: false, error: "forbidden" };
    if (!isUuid(personId)) return { ok: false, error: "notFound" };

    const { error } = await supabase.rpc("change_group_role", {
        p_group_id: groupId,
        p_person_id: personId,
        // The generated type says string, but the function takes null for "leave".
        p_role: null as unknown as string,
        p_on: todayIso(),
    });
    return error ? failure(error.code, "Remove from my group") : { ok: true };
}
