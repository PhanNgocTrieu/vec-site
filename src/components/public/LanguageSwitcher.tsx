"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Language names are written in their own language. */
const NAMES = { en: "English", vi: "Tiếng Việt" } as const;

/** Links to the same page in the other languages. */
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
                    <Link
                        key={l}
                        href={pathname}
                        locale={l}
                        lang={l}
                        hrefLang={l}
                        className="text-brand-navy font-medium underline-offset-4 hover:underline"
                    >
                        {NAMES[l]}
                    </Link>
                ))}
        </nav>
    );
}
