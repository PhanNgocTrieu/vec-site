"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AVATAR_BUCKET } from "@/lib/users/avatar";
import { userEditSchema, type UserEditInput } from "@/lib/validation/user-edit";

export type UserActionError =
    "invalid" | "notFound" | "lastManager" | "adminOnly" | "self" | "failed";
export type UserActionResult =
    { ok: true } | { ok: false; error: UserActionError };

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Maps a database error to what the form shows; logs only the error code. */
function failure(code: string | undefined, context: string): UserActionResult {
    switch (code) {
        // The last active System admin would lose the right.
        case "VEC01":
            return { ok: false, error: "lastManager" };
        // A sub-admin touched a System admin, or that responsibility (migration sub_admin).
        case "VEC02":
            return { ok: false, error: "adminOnly" };
        case "P0002":
            return { ok: false, error: "notFound" };
        // remove_user(): the caller tried to remove themselves.
        case "42501":
            return { ok: false, error: "self" };
        // Unknown position or responsibility.
        case "23503":
            return { ok: false, error: "invalid" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

/**
 * Changes a user's position and responsibilities (users.manage), in one transaction
 * through update_user_access(); the name follows their member record. The new rights apply from
 * the user's next page load: every page reads them again.
 */
export async function updateUser(
    id: string,
    input: UserEditInput,
): Promise<UserActionResult> {
    await requirePermission("users.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const parsed = userEditSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;

    const supabase = await createClient();
    const profile = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", id)
        .maybeSingle();
    if (profile.error) return failure(profile.error.code, "Read user");
    if (!profile.data) return { ok: false, error: "notFound" };
    const { error } = await supabase.rpc("update_user_access", {
        target_user_id: id,
        new_full_name: profile.data.full_name,
        new_position_code: v.positionCode,
        new_responsibility_codes: v.responsibilityCodes,
    });
    return error ? failure(error.code, "Update user") : { ok: true };
}

/**
 * Removes a user from the admin (users.manage; spec 3.6, decision 9.5) through
 * remove_user(), with the caller's session so the audit log names who did it. The Auth
 * account is deleted: they cannot sign in, and their open session ends at their next
 * page load (no profile left). Records they made stay, with no author. To let them back,
 * invite them again. Nobody removes themselves; only a System admin removes a
 * System admin, and the last one cannot be removed.
 * Their photos are deleted too (Storage policy: users.manage).
 */
export async function removeUser(id: string): Promise<UserActionResult> {
    await requirePermission("users.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };
    const supabase = await createClient();
    const { error } = await supabase.rpc("remove_user", { p_user_id: id });
    if (error) return failure(error.code, "Remove user");

    // Best effort: a leftover photo is never linked from anywhere.
    const photos = supabase.storage.from(AVATAR_BUCKET);
    const { data: files } = await photos.list(id);
    if (files?.length) {
        const { error: removeError } = await photos.remove(
            files.map((f) => `${id}/${f.name}`),
        );
        if (removeError) console.error("Remove user photos failed");
    }
    return { ok: true };
}
