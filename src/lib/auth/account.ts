import "server-only";
import { cookies } from "next/headers";
import { LOCALE_COOKIE } from "@/i18n/config";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import type { ActiveUser } from "./permissions";

/**
 * Saves the signed-in user's own name and/or admin language, acting as that user (RLS and
 * the profile guard allow exactly these two columns; the audit log records the change).
 * A new language also goes to the cookie (login page) and to user_metadata.locale, which
 * Supabase emails read (plan section 9, S1.2).
 */
export async function saveOwnProfile(
    user: ActiveUser,
    changes: { fullName?: string; locale?: Locale },
): Promise<void> {
    const supabase = await createClient();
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
        const { error: metadataError } = await supabase.auth.updateUser({
            data: { locale: changes.locale },
        });
        if (metadataError) throw metadataError;
        (await cookies()).set(LOCALE_COOKIE, changes.locale, {
            path: "/",
            maxAge: 60 * 60 * 24 * 365,
            sameSite: "lax",
        });
    }
}
