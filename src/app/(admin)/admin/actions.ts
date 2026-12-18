"use server";

import { hasLocale } from "next-intl";
import { redirect } from "next/navigation";
import { routing } from "@/i18n/routing";
import { saveOwnProfile } from "@/lib/auth/account";
import { LOGIN_PATH, requireActiveUser } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";

/** Ends this browser's session and returns to the login page. */
export async function signOut() {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "local" });
    redirect(LOGIN_PATH);
}

/** Language switch at the bottom of the sidebar and drawer (SidebarFooter). */
export async function setAdminLocale(formData: FormData) {
    const user = await requireActiveUser();
    const locale = String(formData.get("locale") ?? "");
    if (!hasLocale(routing.locales, locale)) return;
    await saveOwnProfile(user, { locale });
}
