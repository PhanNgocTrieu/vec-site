import "server-only";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LOCALE_COOKIE } from "@/i18n/config";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { LOGIN_PATH, type ActiveUser } from "./permissions";

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * The session was revoked elsewhere (signed out on every device, local database reset)
 * while this browser's token is still valid: pages open, because they only check the
 * token, but Supabase Auth refuses the session (004 T036). End it in this browser and
 * show the login page, instead of an error page.
 */
async function endRevokedSession(supabase: Client): Promise<never> {
    await supabase.auth.signOut({ scope: "local" });
    redirect(`${LOGIN_PATH}?error=session_ended`);
}

/**
 * Saves the signed-in user's own name and/or admin language, acting as that user (RLS and
 * the profile guard allow exactly these two columns; the audit log records the change).
 * A new language also goes to the cookie (login page) and to user_metadata.locale, which
 * Supabase emails read (plan section 9, S1.2). Server actions only (it may sign out).
 *
 * The session is checked with Supabase Auth first, so a revoked session saves nothing
 * (004 T036); the language goes to Auth before the profile for the same reason.
 */
export async function saveOwnProfile(
    user: ActiveUser,
    changes: { fullName?: string; locale?: Locale },
): Promise<void> {
    const supabase = await createClient();
    const { error: sessionError } = await supabase.auth.getUser();
    if (isAuthSessionMissingError(sessionError))
        await endRevokedSession(supabase);
    if (sessionError) throw sessionError;

    if (changes.locale !== undefined) {
        const { error: metadataError } = await supabase.auth.updateUser({
            data: { locale: changes.locale },
        });
        if (isAuthSessionMissingError(metadataError))
            await endRevokedSession(supabase);
        if (metadataError) throw metadataError;
    }

    const { error } = await supabase
        .from("profiles")
        .update({
            ...(changes.fullName !== undefined && {
                full_name: changes.fullName,
            }),
            ...(changes.locale !== undefined && { locale: changes.locale }),
        })
        .eq("id", user.id);
    if (error) throw error;

    if (changes.locale !== undefined) {
        (await cookies()).set(LOCALE_COOKIE, changes.locale, {
            path: "/",
            maxAge: 60 * 60 * 24 * 365,
            sameSite: "lax",
        });
    }
}
