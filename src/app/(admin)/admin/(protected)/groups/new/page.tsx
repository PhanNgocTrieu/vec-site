import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { GroupForm } from "../GroupForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Groups");
    return { title: t("addTitle") };
}

/** Add a ministry or small group (groups.manage); people are added on its page. */
export default async function NewGroupPage() {
    await requirePermission("groups.manage");
    const t = await getTranslations("Groups");

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href="/admin/groups"
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToList")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("addTitle")}
                </h1>
                <p className="text-muted-foreground text-sm">{t("addIntro")}</p>
            </div>
            <GroupForm />
        </section>
    );
}
