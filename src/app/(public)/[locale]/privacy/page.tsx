import type { Metadata } from "next";
import {
    getFormatter,
    getTranslations,
    setRequestLocale,
} from "next-intl/server";
import { church } from "@/content/church";
import { isPlaceholder, placeholderFor } from "@/content/placeholder";
import type { Locale } from "@/i18n/routing";
import { localeAlternates } from "@/lib/site";

/** Change this date whenever the policy text changes. */
const UPDATED = new Date("2026-12-06T00:00:00+07:00");

const SECTIONS = [
    "collect",
    "use",
    "where",
    "keep",
    "spam",
    "cookies",
    "rights",
] as const;

export async function generateMetadata({
    params,
}: PageProps<"/[locale]/privacy">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Privacy" });
    return {
        title: t("title"),
        description: t("description"),
        alternates: localeAlternates("/privacy", locale as Locale),
    };
}

/** 002 US6: what the site collects (the contact form only), where it goes, for how long. */
export default async function PrivacyPage({
    params,
}: PageProps<"/[locale]/privacy">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Privacy");
    const format = await getFormatter();
    const heading = "font-heading text-brand-navy text-xl font-semibold";
    const hasEmail = !isPlaceholder(church.email);

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
            <header className="flex flex-col gap-3">
                <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                    {t("title")}
                </h1>
                <p className="text-muted-foreground text-sm">
                    {t("updated", {
                        date: format.dateTime(UPDATED, {
                            dateStyle: "long",
                            timeZone: "Asia/Ho_Chi_Minh",
                        }),
                    })}
                </p>
                <p className="text-lg">{t("intro")}</p>
            </header>

            {SECTIONS.map((section) => (
                <section
                    key={section}
                    aria-labelledby={section}
                    className="flex flex-col gap-2"
                >
                    <h2 id={section} className={heading}>
                        {t(`${section}Title`)}
                    </h2>
                    <p>{t(section)}</p>
                </section>
            ))}

            <section aria-labelledby="contact" className="flex flex-col gap-2">
                <h2 id="contact" className={heading}>
                    {t("contactTitle")}
                </h2>
                <p>{t("contact")}</p>
                {hasEmail ? (
                    <a
                        href={`mailto:${church.email}`}
                        className="text-brand-navy font-medium underline underline-offset-4"
                    >
                        {church.email}
                    </a>
                ) : (
                    <p className="text-muted-foreground">
                        {placeholderFor(locale)}
                    </p>
                )}
            </section>
        </div>
    );
}
