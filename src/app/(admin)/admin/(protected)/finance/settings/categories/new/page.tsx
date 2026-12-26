import { FreshForm } from "@/components/admin/FreshForm";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { CategoryForm } from "../../CategoryForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Add an income or expense category (finance.manage_categories). */
export default async function NewCategoryPage() {
    await requirePermission("finance.manage_categories");
    const t = await getTranslations("Finance.settings");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.newCategory")}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
            />
            <FreshForm>
                <CategoryForm />
            </FreshForm>
        </section>
    );
}
