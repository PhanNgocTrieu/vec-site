import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { CategoryForm } from "../CategoryForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("PlanCategories");
    return { title: t("addTitle") };
}

/** Add a plan category (plans.manage). */
export default async function NewPlanCategoryPage() {
    await requirePermission("plans.manage");
    const t = await getTranslations("PlanCategories");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("addTitle")}
                crumbs={[
                    {
                        label: t("title"),
                        href: "/admin/functions/plan-categories",
                    },
                ]}
            />
            <FreshForm>
                <CategoryForm
                    defaults={{ nameEn: "", nameVi: "", sortOrder: "100" }}
                />
            </FreshForm>
        </section>
    );
}
