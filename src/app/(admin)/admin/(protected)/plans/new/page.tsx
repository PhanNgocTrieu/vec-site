import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { EMPTY_PLAN, planGroups } from "../data";
import { PlanForm } from "../PlanForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("newHeading") };
}

/** Add a plan (plans.manage). */
export default async function NewPlanPage() {
    await requirePermission("plans.manage");
    const t = await getTranslations("Plans");
    const groups = await planGroups(await createClient(), await getLocale());
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("newHeading")}
                description={t("newIntro")}
                crumbs={[{ label: t("title"), href: "/admin/plans" }]}
            />
            <PlanForm defaults={EMPTY_PLAN} groups={groups} />
        </section>
    );
}
