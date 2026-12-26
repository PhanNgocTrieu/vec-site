"use server";

import { can, requirePermission } from "@/lib/auth/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { SYSTEM_ADMIN } from "@/lib/users/system-admin";
import { inviteSchema, type InviteInput } from "@/lib/validation/invite";

export type InviteResult =
    | { ok: true; email: string }
    | { ok: false; error: "invalid" | "duplicate" | "failed" };

/**
 * Invites a user (plan section 4.2):
 * 1. the caller must hold users.manage, and users.manage_admins to invite a System admin
 *    (checked before the email goes out);
 * 2. the Auth user is created and emailed with the secret key (a session cannot do this),
 *    and its email is marked confirmed: with sign-up disabled, Supabase sends sign-in codes
 *    only to confirmed users, and an invitation link would expire with the 10-minute code
 *    lifetime. The invitation email points to the login page instead (plan section 9, S4.1);
 * 3. the profile and assignments are written with the caller's session, so RLS applies
 *    and the audit log records who invited; the database links the account to the member
 *    with this email, or creates a member from it (migration account_person);
 * 4. if step 3 fails, the Auth user is deleted again (its profile and assignments go with it),
 *    and so is the member record created from it.
 */
export async function inviteUser(input: InviteInput): Promise<InviteResult> {
    const manager = await requirePermission("users.manage");
    const parsed = inviteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const v = parsed.data;
    if (
        v.responsibilityCodes.includes(SYSTEM_ADMIN) &&
        !can(manager, "users.manage_admins")
    )
        return { ok: false, error: "invalid" };

    const supabase = await createClient();
    const { data: existing, error: lookupError } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", v.email)
        .maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return { ok: false, error: "duplicate" };

    const admin = createAdminClient();
    const { data: invited, error: inviteError } =
        await admin.auth.admin.inviteUserByEmail(v.email, {
            // Read by the invitation email template (language, greeting).
            data: { locale: v.locale, full_name: v.fullName },
        });
    if (inviteError || !invited.user) {
        // An Auth account with this email but no profile.
        if (inviteError?.code === "email_exists") {
            return { ok: false, error: "duplicate" };
        }
        console.error("Invite failed:", inviteError?.code ?? "no user");
        return { ok: false, error: "failed" };
    }
    const id = invited.user.id;

    const saved = await (async () => {
        const confirm = await admin.auth.admin.updateUserById(id, {
            email_confirm: true,
        });
        if (confirm.error) return confirm.error;
        const profile = await supabase.from("profiles").insert({
            id,
            email: v.email,
            full_name: v.fullName,
            locale: v.locale,
            position_code: v.positionCode,
            status: "invited",
            invited_by: manager.id,
        });
        if (profile.error) return profile.error;
        if (v.responsibilityCodes.length) {
            const { error } = await supabase
                .from("user_responsibilities")
                .insert(
                    v.responsibilityCodes.map((code) => ({
                        user_id: id,
                        responsibility_code: code,
                    })),
                );
            if (error) return error;
        }
        return null;
    })();

    if (saved) {
        // Compensate: no half-invited user is left behind.
        const { error: personError } = await admin
            .from("people")
            .delete()
            .eq("profile_id", id)
            .eq("from_account", true);
        if (personError)
            console.error("Invite rollback, member:", personError.code);
        await admin.auth.admin.deleteUser(id);
        // Log the error code only: never personal data.
        console.error("Invite rolled back:", saved.code);
        return { ok: false, error: "failed" };
    }
    return { ok: true, email: v.email };
}
