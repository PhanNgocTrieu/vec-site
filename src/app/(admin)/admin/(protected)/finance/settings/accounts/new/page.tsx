import { FreshForm } from "@/components/admin/FreshForm";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { AccountForm } from "../../AccountForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Add a money account (finance.manage_funds). */
export default async function NewAccountPage() {
    await requirePermission("finance.manage_funds");
    const t = await getTranslations("Finance.settings");
    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.newAccount")}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
                description={t("form.accountIntro")}
            />
            <FreshForm>
                <AccountForm />
            </FreshForm>
        </section>
    );
}
