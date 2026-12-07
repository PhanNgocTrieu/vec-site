import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

/**
 * The public address of this deployment, for absolute links in metadata (hreflang,
 * canonical). next.config.ts sets NEXT_PUBLIC_SITE_URL at build time (src/lib/site-url.ts).
 */
export const SITE_URL = new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
);

/**
 * canonical and hreflang links for one public page, given its path without a locale
 * (for example "/" or "/about"). English is also the x-default.
 */
export function localeAlternates(
    href: string,
    locale: Locale,
): Metadata["alternates"] {
    const path = (l: Locale) => getPathname({ href, locale: l });
    return {
        canonical: path(locale),
        languages: {
            ...Object.fromEntries(routing.locales.map((l) => [l, path(l)])),
            "x-default": path(routing.defaultLocale),
        },
    };
}

/** Absolute address of a public page in one language, for example https://…/vi/about. */
export function publicPageUrl(href: string, locale: Locale): string {
    return new URL(getPathname({ href, locale }), SITE_URL).toString();
}
