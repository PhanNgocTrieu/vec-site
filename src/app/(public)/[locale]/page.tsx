import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Logo } from "@/components/brand/Logo";
import type { Locale } from "@/i18n/routing";
import { localeAlternates } from "@/lib/site";

export async function generateMetadata({
    params,
}: PageProps<"/[locale]">): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "Public" });
    return {
        // The home page shows the church name alone, without the template.
        title: { absolute: t("churchName") },
        alternates: localeAlternates("/", locale as Locale),
    };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Public");

    // Temporary home page (001): the church name and vision in the page's language.
    // The real home page comes with 002-public-site.
    return (
        <div className="mx-auto flex max-w-2xl flex-col items-start gap-6 px-6 py-16">
            <Logo size={72} />
            <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                {t("churchName")}
            </h1>
            <p className="text-lg">{t("vision")}</p>
        </div>
    );
}
