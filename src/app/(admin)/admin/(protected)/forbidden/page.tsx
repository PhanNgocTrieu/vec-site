import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import { Button } from "@/components/ui/button";
import { requireActiveUser } from "@/lib/auth/permissions";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Where requirePermission() sends a signed-in user who lacks a permission. Shows no data. */
export default async function ForbiddenPage() {
    await requireActiveUser();
    const t = await getTranslations("Admin");
    return (
        <section className="border-line bg-surface shadow-card rounded-card mx-auto max-w-lg border">
            <EmptyState
                icon={ShieldAlert}
                headingLevel="h1"
                title={t("forbiddenTitle")}
                body={t("forbiddenBody")}
                action={
                    <Button asChild variant="outline">
                        <Link href="/admin">{t("backToDashboard")}</Link>
                    </Button>
                }
            />
        </section>
    );
}
