import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
    const { locale } = await params;
    setRequestLocale(locale);
    const t = await getTranslations("Public");
    const otherHref = locale === "vi" ? "/" : "/vi";

    return (
        <main>
            <h1>{t("churchName")}</h1>
            <p>{t("vision")}</p>
            <Link href={otherHref}>{t("switchLanguage")}</Link>
        </main>
    );
}
