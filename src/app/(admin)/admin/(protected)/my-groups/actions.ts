"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import {
    changeValues,
    memberChangeSchema,
    type MemberChangeInput,
} from "@/lib/validation/member-change";
import { todayIso } from "@/lib/validation/person";

export type MyGroupActionError =
    "notFound" | "forbidden" | "alreadyIn" | "failed";
export type MyGroupActionResult =
    { ok: true } | { ok: false; error: MyGroupActionError };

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

    const { error } = await supabase.rpc("change_group_role", {
        p_group_id: groupId,
        p_person_id: personId,
        p_role: "member",
        p_on: todayIso(),
    });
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

export type ChangeRequestError =
    "notFound" | "forbidden" | "noChanges" | "invalid" | "failed";
export type ChangeRequestResult =
    { ok: true } | { ok: false; error: ChangeRequestError };

/**
 * A group lead asks for changes to a current member's basic details (004 US11, plan D20).
 * Nothing changes in the record until a reviewer approves. request_member_change checks
 * again that the person is a current member of a group this user leads, reads the old
 * values itself and drops fields that did not change.
 */
export async function requestMemberChange(
    groupId: string,
    personId: string,
    input: MemberChangeInput,
): Promise<ChangeRequestResult> {
    const supabase = await leadOf(groupId);
    if (!supabase) return { ok: false, error: "forbidden" };
    if (!isUuid(personId)) return { ok: false, error: "notFound" };
    const parsed = memberChangeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };

    const { error } = await supabase.rpc("request_member_change", {
        p_person_id: personId,
        p_values: changeValues(parsed.data),
    });
    if (!error) return { ok: true };
    switch (error.code) {
        case "42501":
            return { ok: false, error: "forbidden" };
        case "P0002":
            return { ok: false, error: "notFound" };
        // The only 22023 our values can cause: nothing differs from the record.
        case "22023":
            return { ok: false, error: "noChanges" };
        case "23514":
        case "22007":
        case "22008":
            return { ok: false, error: "invalid" };
        default:
            console.error("Request member change failed:", error.code);
            return { ok: false, error: "failed" };
    }
}
