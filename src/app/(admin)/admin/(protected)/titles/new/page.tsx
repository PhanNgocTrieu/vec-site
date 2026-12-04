import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { TitleForm } from "../TitleForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export default async function NewTitlePage() {
    await requirePermission("titles.manage");
    const t = await getTranslations("Titles");
    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href="/admin/titles"
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToTitles")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("newTitle")}
                </h1>
                <p className="text-muted-foreground text-sm">{t("noAccess")}</p>
            </div>
            <TitleForm />
        </section>
    );
}
