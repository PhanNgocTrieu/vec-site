import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requireActiveUser } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Where requirePermission() sends a signed-in user who lacks a permission. Shows no data. */
export default async function ForbiddenPage() {
    await requireActiveUser();
    const t = await getTranslations("Admin");
    return (
        <section className="mx-auto max-w-lg py-10 text-center">
            <h1 className="font-heading text-brand-navy text-xl font-semibold">
                {t("forbiddenTitle")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("forbiddenBody")}</p>
            <Link
                href="/admin"
                className="text-brand-gold-text mt-4 inline-block font-medium underline underline-offset-4"
            >
                {t("backToDashboard")}
            </Link>
        </section>
    );
}
