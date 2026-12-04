"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { userEditSchema, type UserEditInput } from "@/lib/validation/user-edit";

export type UserActionError =
    "invalid" | "notFound" | "lastManager" | "hiddenTitle" | "failed";
export type UserActionResult =
    { ok: true } | { ok: false; error: UserActionError };

/** About ten years: Supabase Auth has no "forever"; enabling the account lifts it. */
const BAN_DURATION = "87600h";

const isUuid = (id: string) => z.uuid().safeParse(id).success;

/** Maps a database error to what the form shows; logs only the error code. */
function failure(code: string | undefined, context: string): UserActionResult {
    switch (code) {
        // The last active user manager would lose the right (migration keep_a_user_manager).
        case "VEC01":
            return { ok: false, error: "lastManager" };
        case "P0002":
            return { ok: false, error: "notFound" };
        // update_user_access(): a hidden title cannot be newly assigned.
        case "22023":
            return { ok: false, error: "hiddenTitle" };
        // Unknown position, responsibility or title.
        case "23503":
            return { ok: false, error: "invalid" };
        default:
            console.error(`${context} failed:`, code ?? "unknown");
            return { ok: false, error: "failed" };
    }
}

/**
 * Changes a user's name, position, responsibilities and titles (users.manage), in one
 * transaction through update_user_access() (plan section 4.2). The new rights apply from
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
    const { error } = await supabase.rpc("update_user_access", {
        target_user_id: id,
        new_full_name: v.fullName,
        new_position_code: v.positionCode,
        new_responsibility_codes: v.responsibilityCodes,
        new_title_ids: v.titleIds,
    });
    return error ? failure(error.code, "Update user") : { ok: true };
}

/**
 * Disables or enables an account (users.manage; plan section 4.2):
 * 1. the profile status changes with the caller's session, so RLS, the audit log and the
 *    "last user manager" rule apply. A disabled user has no permissions from that moment,
 *    and is signed out at their next page load or action;
 * 2. the Auth account is banned (or the ban lifted) with the secret key, so the user can
 *    neither sign in nor refresh a session;
 * 3. if step 2 fails, step 1 is undone with the secret key (callers who just disabled
 *    themselves no longer have the right to), so the two never disagree.
 * Enabling returns an account to "active", or to "invited" if it never signed in.
 */
export async function setUserDisabled(
    id: string,
    disabled: boolean,
): Promise<UserActionResult> {
    await requirePermission("users.manage");
    if (!isUuid(id)) return { ok: false, error: "notFound" };

    const supabase = await createClient();
    const { data: profile, error: readError } = await supabase
        .from("profiles")
        .select("status, activated_at, disabled_at")
        .eq("id", id)
        .maybeSingle();
    if (readError) return failure(readError.code, "Read user");
    if (!profile) return { ok: false, error: "notFound" };

    const before = { status: profile.status, disabled_at: profile.disabled_at };
    const after = disabled
        ? { status: "disabled", disabled_at: new Date().toISOString() }
        : {
              status: profile.activated_at ? "active" : "invited",
              disabled_at: null,
          };
    if ((profile.status === "disabled") === disabled) {
        // Already in that state (for example a second click): make sure Auth agrees.
        Object.assign(after, before);
    }

    const { error: updateError } = await supabase
        .from("profiles")
        .update(after)
        .eq("id", id);
    if (updateError) return failure(updateError.code, "Change user status");

    const admin = createAdminClient();
    const { error: banError } = await admin.auth.admin.updateUserById(id, {
        ban_duration: disabled ? BAN_DURATION : "none",
    });
    if (banError) {
        await admin.from("profiles").update(before).eq("id", id);
        return failure(banError.code, "Ban user");
    }
    return { ok: true };
}
