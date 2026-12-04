import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Public");
    const otherHref = locale === "vi" ? "/" : "/vi";

    // Temporary home page (001): shows the logo, brand colours and Vietnamese text.
    // The real page comes with 001 T026 and 002-public-site.
    return (
        <main className="mx-auto flex max-w-2xl flex-col items-start gap-6 px-6 py-16">
            <Logo size={72} />
            <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                {t("churchName")}
            </h1>
            <p className="text-lg">{t("vision")}</p>
            <Link
                href={otherHref}
                className="text-brand-gold-text font-medium underline underline-offset-4"
            >
                {t("switchLanguage")}
            </Link>
        </main>
    );
}
