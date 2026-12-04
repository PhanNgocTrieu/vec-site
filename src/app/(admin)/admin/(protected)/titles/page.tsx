import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

// Placeholder until 001 T024 builds this page; the permission check is already final.
export default async function Page() {
    await requirePermission("titles.manage");
    const t = await getTranslations("Admin");
    return (
        <section>
            <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                {t("nav.titles")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("comingSoon")}</p>
        </section>
    );
}
