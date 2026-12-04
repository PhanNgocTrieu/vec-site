import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/** 404 inside the public layout (header, footer, language switch). Next adds noindex. */
export default async function NotFound() {
    const t = await getTranslations("Public");
    return (
        <div className="mx-auto flex max-w-2xl flex-col items-start gap-4 px-6 py-16">
            <title>{t("notFoundTitle")}</title>
            <h1 className="font-heading text-brand-navy text-3xl font-semibold">
                {t("notFoundTitle")}
            </h1>
            <p>{t("notFoundBody")}</p>
            <Link
                href="/"
                className="text-brand-gold-text font-medium underline underline-offset-4"
            >
                {t("backHome")}
            </Link>
        </div>
    );
}
