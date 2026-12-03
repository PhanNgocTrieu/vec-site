import { getTranslations } from "next-intl/server";

export default async function NotFound() {
    const t = await getTranslations("Public");
    return (
        <main>
            <h1>{t("notFoundTitle")}</h1>
            <p>{t("notFoundBody")}</p>
        </main>
    );
}
