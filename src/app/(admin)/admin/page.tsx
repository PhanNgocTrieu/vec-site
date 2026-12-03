import { getTranslations } from "next-intl/server";

export default async function AdminHome() {
    const t = await getTranslations("Admin");
    return <h1>{t("dashboardTitle")}</h1>;
}
