import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { toTimeInput } from "@/lib/events/time";
import { createClient } from "@/lib/supabase/server";
import {
    PLAN_COLUMNS,
    picChoices,
    planCategories,
    type PlanRow,
} from "../../data";
import { PlanForm } from "../../PlanForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Plans");
    return { title: t("editHeading") };
}

/** Edit a plan (plans.manage); one that is done is locked. */
export default async function EditPlanPage({
    params,
}: PageProps<"/admin/plans/[id]/edit">) {
    await requirePermission("plans.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Plans");
    const locale = await getLocale();
    const supabase = await createClient();
    const [{ data, error }, categories, pics] = await Promise.all([
        supabase.from("plans").select(PLAN_COLUMNS).eq("id", id).maybeSingle(),
        planCategories(supabase, locale),
        picChoices(supabase),
    ]);
    if (error) throw error;
    if (!data) notFound();
    const plan = data as PlanRow;
    if (plan.status === "done") redirect(`/admin/plans/${plan.id}`);
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editHeading")}
                crumbs={[
                    { label: t("title"), href: "/admin/plans" },
                    {
                        label: plan.title,
                        href: `/admin/plans/${plan.id}`,
                    },
                ]}
            />
            <FreshForm>
                <PlanForm
                    planId={plan.id}
                    categories={categories}
                    pics={pics}
                    defaults={{
                        title: plan.title,
                        description: plan.description ?? "",
                        situation: plan.situation ?? "",
                        goal: plan.goal ?? "",
                        address: plan.address ?? "",
                        object: plan.object ?? "",
                        categoryId: plan.category_id ?? "",
                        picId: plan.pic_id ?? "",
                        startsAt: toTimeInput(plan.starts_at),
                        endsAt: toTimeInput(plan.ends_at),
                    }}
                />
            </FreshForm>
        </section>
    );
}
