import { getTranslations } from "next-intl/server";

export async function PublicFooter() {
    const t = await getTranslations("Public");
    return (
        <footer className="text-muted-foreground border-t text-sm">
            <div className="mx-auto flex max-w-5xl flex-col gap-1 px-6 py-6">
                <p className="text-brand-navy font-medium">{t("churchName")}</p>
                <p>{t("vision")}</p>
            </div>
        </footer>
    );
}
