"use client";

import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Language names are written in their own language. */
const NAMES = { en: "English", vi: "Tiếng Việt" } as const;

/**
 * Links to the same page in the other languages. The address is the page's own address in
 * that language ("/" for English, not "/en"). next-intl's Link would point to "/en" and rely
 * on the proxy redirecting it, which a production build skips on client navigation.
 */
export function LanguageSwitcher() {
    const t = useTranslations("Public");
    const locale = useLocale();
    const pathname = usePathname();

    return (
        <nav
            aria-label={t("languages")}
            className="flex items-center gap-3 text-sm"
        >
            {routing.locales
                .filter((l) => l !== locale)
                .map((l) => (
                    <NextLink
                        key={l}
                        href={getPathname({ href: pathname, locale: l })}
                        lang={l}
                        hrefLang={l}
                        className="text-brand-navy font-medium whitespace-nowrap underline-offset-4 hover:underline"
                    >
                        {NAMES[l]}
                    </NextLink>
                ))}
        </nav>
    );
}
