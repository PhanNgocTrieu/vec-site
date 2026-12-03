import { getTranslations } from "next-intl/server";

export default async function LoginPage() {
    const t = await getTranslations("Admin");
    return <h1>{t("loginTitle")}</h1>;
}
