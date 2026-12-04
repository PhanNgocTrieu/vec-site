import { getTranslations } from "next-intl/server";

// Admin pages render per request (see the admin layout).
export const instant = false;

export default async function AdminHome() {
    const t = await getTranslations("Admin");
    return <h1>{t("dashboardTitle")}</h1>;
}
