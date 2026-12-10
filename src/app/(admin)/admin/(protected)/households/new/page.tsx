import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { requirePermission } from "@/lib/auth/permissions";
import { NewHouseholdForm } from "./NewHouseholdForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Households");
    return { title: t("addTitle") };
}

/**
 * Suggest a new household (member_changes.request, 004 US3, plan D31): its first person,
 * their relation, the name and shared address, sent for approval.
 */
export default async function NewHouseholdPage() {
    await requirePermission("member_changes.request");
    const t = await getTranslations("Households");

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <Link
                    href="/admin/households"
                    className="text-brand-gold-text text-sm font-medium underline underline-offset-4"
                >
                    {t("backToList")}
                </Link>
                <h1 className="font-heading text-brand-navy text-2xl font-semibold">
                    {t("addTitle")}
                </h1>
                <p className="text-muted-foreground max-w-2xl text-sm">
                    {t("addIntro")}
                </p>
            </div>
            <NewHouseholdForm />
        </section>
    );
}
