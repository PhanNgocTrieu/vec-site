import { getTranslations } from "next-intl/server";
import Link from "next/link";

/**
 * 404 inside the admin shell (menu, `html lang` from the admin layout), in the user's
 * language: shown when an admin page calls notFound() and, through `[...rest]`, for any
 * unknown admin address. Next adds noindex. Shows no data.
 */
export default async function AdminNotFound() {
    const t = await getTranslations("Admin");
    return (
        <section className="mx-auto max-w-lg py-10 text-center">
            <title>{t("notFoundTitle")}</title>
            <h1 className="font-heading text-brand-navy text-xl font-semibold">
                {t("notFoundTitle")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("notFoundBody")}</p>
            <Link
                href="/admin"
                className="text-brand-gold-text mt-4 inline-block font-medium underline underline-offset-4"
            >
                {t("backToDashboard")}
            </Link>
        </section>
    );
}
