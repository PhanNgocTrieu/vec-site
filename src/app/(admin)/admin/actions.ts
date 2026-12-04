"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LOCALE_COOKIE } from "@/i18n/config";
import { routing } from "@/i18n/routing";
import { LOGIN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

/** Ends this browser's session and returns to the login page. */
export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
    redirect(LOGIN_PATH);
}

/**
 * Saves the signed-in user's admin language: on the profile (every device), in the
 * cookie (the login page), and in user_metadata (Supabase emails, plan section 9, S1.2).
 */
export async function setAdminLocale(formData: FormData) {
    const user = await requireActiveUser();
    const locale = String(formData.get("locale") ?? "");
    if (!hasLocale(routing.locales, locale)) return;

    const supabase = await createClient();
    // RLS lets every user change their own language (plan section 3.4).
    const { error } = await supabase
        .from("profiles")
        .update({ locale })
        .eq("id", user.id);
    if (error) throw error;
    const { error: metadataError } = await supabase.auth.updateUser({
        data: { locale },
    });
    if (metadataError) throw metadataError;

    (await cookies()).set(LOCALE_COOKIE, locale, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
    });
}
