"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { milestoneSchema, type MilestoneInput } from "@/lib/validation/person";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

export type AccountLinkError = "notFound" | "taken" | "forbidden" | "failed";
export type AccountLinkResult =
    { ok: true } | { ok: false; error: AccountLinkError };

/**
 * Links an admin account to a person record, or unlinks it with null (users.manage, and members.view to see the record). One account links to at
 * most one person; link_person_account checks the permissions again.
 */
export async function linkAccount(
    personId: string,
    profileId: string | null,
): Promise<AccountLinkResult> {
    await requirePermission("users.manage");
    if (!isUuid(personId) || (profileId !== null && !isUuid(profileId)))
        return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { error } = await supabase.rpc("link_person_account", {
        p_person_id: personId,
        // Left out: unlink.
        p_profile_id: profileId ?? undefined,
    });
    if (!error) return { ok: true };
    switch (error.code) {
        case "23505":
            return { ok: false, error: "taken" };
        case "P0002":
            return { ok: false, error: "notFound" };
        case "42501":
            return { ok: false, error: "forbidden" };
        default:
            console.error("Link account failed:", error.code);
            return { ok: false, error: "failed" };
    }
}

export type MilestoneError = "invalid" | "notFound" | "failed";
export type MilestoneResult =
    { ok: true } | { ok: false; error: MilestoneError };

function milestoneFailure(
    code: string | undefined,
    context: string,
): MilestoneResult {
    if (["23514", "22007", "22008", "22P02"].includes(code ?? ""))
        return { ok: false, error: "invalid" };
    // 23503: the person was deleted meanwhile.
    if (code === "23503") return { ok: false, error: "notFound" };
    console.error(`${context} failed:`, code ?? "unknown");
    return { ok: false, error: "failed" };
}

/** Adds a milestone to a person (id null) or changes one (members.manage). */
export async function saveMilestone(
    personId: string,
    id: string | null,
    input: MilestoneInput,
): Promise<MilestoneResult> {
    await requirePermission("members.manage");
    if (!isUuid(personId) || (id !== null && !isUuid(id)))
        return { ok: false, error: "notFound" };
    const parsed = milestoneSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const row = {
        content: parsed.data.content,
        happened_on: parsed.data.happenedOn || null,
    };
    const supabase = await createClient();
    if (id === null) {
        const { error } = await supabase
            .from("person_milestones")
            .insert({ ...row, person_id: personId });
        return error
            ? milestoneFailure(error.code, "Add milestone")
            : { ok: true };
    }
    const { data, error } = await supabase
        .from("person_milestones")
        .update(row)
        .eq("id", id)
        .eq("person_id", personId)
        .select("id");
    if (error) return milestoneFailure(error.code, "Save milestone");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}

/** Deletes a milestone (members.manage). */
export async function deleteMilestone(id: string): Promise<MilestoneResult> {
    await requirePermission("members.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { data, error } = await supabase
        .from("person_milestones")
        .delete()
        .eq("id", id)
        .select("id");
    if (error) return milestoneFailure(error.code, "Delete milestone");
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
}
