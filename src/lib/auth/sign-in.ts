import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Why a sign-in was refused, or why the user was signed out, as shown on the login page
 * (`?error=`). session_ended: the session was revoked elsewhere (004 T036).
 */
export type SignInError =
    | "code_invalid"
    | "link_invalid"
    | "not_invited"
    | "disabled"
    | "google_failed"
    | "session_ended";

export const SIGN_IN_ERRORS: readonly SignInError[] = [
    "code_invalid",
    "link_invalid",
    "not_invited",
    "disabled",
    "google_failed",
    "session_ended",
];

/**
 * Runs after Supabase has created a session (code, link or Google): turns an invited
 * profile active, refuses accounts without a profile or that are disabled (and ends
 * their session), and keeps the email language in step with the profile.
 */
export async function finishSignIn(
    supabase: SupabaseClient<Database>,
    user: User,
): Promise<"ok" | Extract<SignInError, "not_invited" | "disabled">> {
    const { data: status, error } = await supabase.rpc("activate_current_user");
    if (error) throw error;

    if (status !== "active") {
        await supabase.auth.signOut({ scope: "local" });
        return status === "disabled" ? "disabled" : "not_invited";
    }

    // Supabase emails read user_metadata.locale; a Google sign-in may overwrite it
    // (plan section 9, S1.2), so copy the profile's language back after each sign-in.
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("locale")
        .eq("id", user.id)
        .single();
    if (profileError) throw profileError;
    if (user.user_metadata?.locale !== profile.locale) {
        const { error: updateError } = await supabase.auth.updateUser({
            data: { locale: profile.locale },
        });
        if (updateError) throw updateError;
    }

    return "ok";
}
