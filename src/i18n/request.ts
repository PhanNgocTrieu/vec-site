import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { LOCALE_COOKIE, TIME_ZONE } from "./config";
import { loadMessages } from "./messages";
import { routing, type Locale } from "./routing";

/** Admin language: the signed-in user's saved choice, then the login-page cookie, then English. */
async function adminLocale(): Promise<Locale> {
    // Per-request only: reading the session checks token expiry with Date.now(),
    // which Cache Components refuses during prerendering.
    await connection();
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;

    if (userId) {
        const { data: profile } = await supabase
            .from("profiles")
            .select("locale")
            .eq("id", userId)
            .maybeSingle();
        if (hasLocale(routing.locales, profile?.locale)) return profile.locale;
    }

    const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
    if (hasLocale(routing.locales, fromCookie)) return fromCookie;

    return routing.defaultLocale;
}

/**
 * Public pages take their locale from the URL (`[locale]` segment) and never read cookies,
 * so they stay static. Admin pages have no locale in the URL.
 */
export default getRequestConfig(async ({ requestLocale }) => {
    const fromUrl = await requestLocale;
    const locale = hasLocale(routing.locales, fromUrl)
        ? fromUrl
        : await adminLocale();

    return {
        locale,
        timeZone: TIME_ZONE,
        messages: await loadMessages(locale),
    };
});
