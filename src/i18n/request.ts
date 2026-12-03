import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { routing } from "./routing";

/**
 * Public pages get their locale from the URL (`[locale]` segment).
 * Admin pages have no locale in the URL: they use the NEXT_LOCALE cookie for now.
 * The user's saved language (profiles.locale) is added in 001 T016.
 */
export default getRequestConfig(async ({ requestLocale }) => {
    const fromUrl = await requestLocale;
    let locale: string = routing.defaultLocale;

    if (hasLocale(routing.locales, fromUrl)) {
        locale = fromUrl;
    } else {
        const fromCookie = (await cookies()).get("NEXT_LOCALE")?.value;
        if (hasLocale(routing.locales, fromCookie)) locale = fromCookie;
    }

    return {
        locale,
        messages: (await import(`../../messages/${locale}.json`)).default,
    };
});
