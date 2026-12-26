import { FreshForm } from "@/components/admin/FreshForm";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";
import { CategoryForm } from "../../CategoryForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Rename a category (finance.manage_categories). */
export default async function EditCategoryPage({
    params,
}: PageProps<"/admin/finance/settings/categories/[id]">) {
    await requirePermission("finance.manage_categories");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.settings");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: category, error } = await supabase
        .from("finance_categories")
        .select("id, direction, name_en, name_vi")
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!category) notFound();

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.editCategory", {
                    name: fundName(category, locale),
                })}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
            />
            <FreshForm>
                <CategoryForm
                    categoryId={category.id}
                    defaults={{
                        direction:
                            category.direction === "expense"
                                ? "expense"
                                : "income",
                        nameEn: category.name_en ?? "",
                        nameVi: category.name_vi ?? "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
