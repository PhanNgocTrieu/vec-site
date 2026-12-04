import { getTranslations } from "next-intl/server";
import { can, requireActiveUser } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

export default async function AdminHome() {
    const user = await requireActiveUser();
    const t = await getTranslations("Admin");

    // Signed in, but no position or responsibility that opens the admin (Staff with none: US3).
    if (!can(user, "admin.access")) {
        return (
            <section className="mx-auto max-w-lg py-10 text-center">
                <h1 className="font-heading text-brand-navy text-xl font-semibold">
                    {t("noResponsibilityTitle")}
                </h1>
                <p className="text-muted-foreground mt-2">
                    {t("noResponsibilityBody")}
                </p>
            </section>
        );
    }

    return (
        <section>
            <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                {t("dashboardTitle")}
            </h1>
            <p className="text-muted-foreground mt-2">{t("dashboardEmpty")}</p>
        </section>
    );
}
