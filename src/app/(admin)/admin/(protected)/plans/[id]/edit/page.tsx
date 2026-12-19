import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { toTimeInput } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import { PLAN_COLUMNS, planGroups, planTitle, type PlanRow } from "../../data";
import { PlanForm } from "../../PlanForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("editHeading") };
}

/** Edit a plan (plans.manage). */
export default async function EditPlanPage({
    params,
}: PageProps<"/admin/plans/[id]/edit">) {
    await requirePermission("plans.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const supabase = await createClient();
    const [{ data, error }, groups] = await Promise.all([
        supabase.from("plans").select(PLAN_COLUMNS).eq("id", id).maybeSingle(),
        planGroups(supabase, locale),
    ]);
    if (error) throw error;
    if (!data) notFound();
    const plan = data as PlanRow;
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editHeading")}
                crumbs={[
                    { label: t("title"), href: "/admin/plans" },
                    {
                        label: planTitle(plan, locale),
                        href: `/admin/plans/${plan.id}`,
                    },
                ]}
            />
            <PlanForm
                planId={plan.id}
                groups={groups}
                defaults={{
                    titleEn: plan.title_en ?? "",
                    titleVi: plan.title_vi ?? "",
                    descriptionEn: plan.description_en ?? "",
                    descriptionVi: plan.description_vi ?? "",
                    location: plan.location ?? "",
                    startsAt: toTimeInput(plan.starts_at),
                    endsAt: toTimeInput(plan.ends_at),
                    groupId: plan.group_id ?? "",
                }}
            />
        </section>
    );
}
