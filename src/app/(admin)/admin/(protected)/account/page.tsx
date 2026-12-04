import { getTranslations } from "next-intl/server";
import { requireActiveUser } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

// Placeholder until 001 T020 builds this page; the permission check is already final.
export default async function Page() {
    await requireActiveUser();
    const t = await getTranslations("Admin");
    return (
        <section>
            <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                {t("nav.account")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("comingSoon")}</p>
        </section>
    );
}
