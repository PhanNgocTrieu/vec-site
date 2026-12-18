"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { lookupPeople, type PersonChoice } from "@/lib/members/lookup";
import { createClient } from "@/lib/supabase/server";
import {
    leaderColumns,
    leaderSchema,
    type LeaderInput,
} from "@/lib/validation/leaders";

export type LeaderActionError = "invalid" | "notFound" | "failed";
export type LeaderActionResult =
    { ok: true; id: string } | { ok: false; error: LeaderActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

function failure(
    code: string | undefined,
    context: string,
): LeaderActionResult {
    // Unknown role, person or group; too long; bad date.
    if (["23503", "23514", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Members matching a name, to appoint (members.manage). */
export async function findLeaderCandidates(
    query: string,
): Promise<PersonChoice[]> {
    await requirePermission("members.manage");
    return lookupPeople(await createClient(), query);
}

/** Appoints a member to a role (members.manage). */
export async function addLeader(
    personId: string,
    input: LeaderInput,
): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(personId)) return { ok: false, error: "invalid" };
    const parsed = leaderSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .insert({ person_id: personId, ...leaderColumns(parsed.data) })
        .select("id")
        .single();
    return error
        ? failure(error.code, "Add leader")
        : { ok: true, id: data.id };
}

/** Changes an appointment: role, title, department or cell group, since when. */
export async function updateLeader(
    id: string,
    input: LeaderInput,
): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = leaderSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .update(leaderColumns(parsed.data))
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Update leader");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}

/** Takes someone off the leader team (the member record stays). */
export async function removeLeader(id: string): Promise<LeaderActionResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("leader_assignments")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return failure(error.code, "Remove leader");
    return data.length ? { ok: true, id } : { ok: false, error: "notFound" };
}
