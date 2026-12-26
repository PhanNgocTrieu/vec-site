import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { z } from "zod";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { deleteCategory } from "../actions";
import { CategoryForm } from "../CategoryForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("PlanCategories");
    return { title: t("editTitle") };
}

/** Change or delete a plan category (plans.manage); one in use is not deleted. */
export default async function PlanCategoryPage({
    params,
}: PageProps<"/admin/functions/plan-categories/[id]">) {
    await requirePermission("plans.manage");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("PlanCategories");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: type, error } = await supabase
        .from("plan_categories")
        .select("id, name_en, name_vi, sort_order")
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!type) notFound();
    const name =
        (locale === "vi"
            ? type.name_vi || type.name_en
            : type.name_en || type.name_vi) ?? "";

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={name}
                crumbs={[
                    {
                        label: t("title"),
                        href: "/admin/functions/plan-categories",
                    },
                ]}
            />
            <FreshForm>
                <CategoryForm
                    categoryId={type.id}
                    defaults={{
                        nameEn: type.name_en ?? "",
                        nameVi: type.name_vi ?? "",
                        sortOrder: String(type.sort_order),
                    }}
                />
            </FreshForm>
            <section
                aria-labelledby="delete-type"
                className="border-line bg-surface rounded-card flex max-w-xl flex-col gap-3 border p-4 md:p-6"
            >
                <h2
                    id="delete-type"
                    className="text-heading text-xl font-semibold"
                >
                    {t("deleteHeading")}
                </h2>
                <p className="text-ink-muted text-sm">{t("deleteHint")}</p>
                <ConfirmDelete
                    action={deleteCategory.bind(null, type.id)}
                    doneHref="/admin/functions/plan-categories?done=deleted"
                    buttonLabel={t("delete")}
                    title={t("confirmTitle", { name })}
                    text={t("confirmText")}
                    confirm={t("delete")}
                    cancel={t("cancel")}
                    errors={{
                        inUse: t("errors.inUse"),
                        notFound: t("errors.notFound"),
                        failed: t("errors.failed"),
                    }}
                    size="lg"
                />
            </section>
        </section>
    );
}
