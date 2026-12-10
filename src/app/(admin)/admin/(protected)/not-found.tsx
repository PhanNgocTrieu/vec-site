import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import { Button } from "@/components/ui/button";

/**
 * 404 inside the admin shell (menu, `html lang` from the admin layout), in the user's
 * language: shown when an admin page calls notFound() and, through `[...rest]`, for any
 * unknown admin address. Next adds noindex. Shows no data.
 */
export default async function AdminNotFound() {
    const t = await getTranslations("Admin");
    return (
        <section className="border-line bg-surface shadow-card rounded-card mx-auto max-w-lg border">
            <title>{t("notFoundTitle")}</title>
            <EmptyState
                icon={SearchX}
                headingLevel="h1"
                title={t("notFoundTitle")}
                body={t("notFoundBody")}
                action={
                    <Button asChild variant="outline">
                        <Link href="/admin">{t("backToDashboard")}</Link>
                    </Button>
                }
            />
        </section>
    );
}
