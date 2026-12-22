import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

/** The public footer while the site is "Coming soon": the church name and the privacy policy. */
export async function PublicFooter() {
    const t = await getTranslations("Public");
    return (
        <footer className="bg-navy text-surface/80 mt-auto text-sm">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
                <p className="text-surface font-medium">{t("churchName")}</p>
                <Link
                    href="/privacy"
                    className="text-surface font-medium underline underline-offset-4"
                >
                    {t("footer.privacy")}
                </Link>
            </div>
        </footer>
    );
}
