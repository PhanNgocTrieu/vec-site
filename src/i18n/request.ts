import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth/session";
import { LOCALE_COOKIE, TIME_ZONE } from "./config";
import { loadMessages } from "./messages";
import { routing, type Locale } from "./routing";

/** Admin language: the signed-in user's saved choice, then the login-page cookie, then English. */
async function adminLocale(): Promise<Locale> {
    const saved = (await getCurrentUser())?.profile?.locale;
    if (hasLocale(routing.locales, saved)) return saved;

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
