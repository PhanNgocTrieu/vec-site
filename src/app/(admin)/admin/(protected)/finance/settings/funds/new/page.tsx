import { FreshForm } from "@/components/admin/FreshForm";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { FundForm } from "../../FundForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Add a fund (finance.manage_funds). */
export default async function NewFundPage() {
    await requirePermission("finance.manage_funds");
    const t = await getTranslations("Finance.settings");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.newFund")}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
            />
            <FreshForm>
                <FundForm />
            </FreshForm>
        </section>
    );
}
