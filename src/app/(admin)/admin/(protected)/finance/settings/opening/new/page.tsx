import { FreshForm } from "@/components/admin/FreshForm";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";
import { OpeningForm } from "../../OpeningForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Add an opening balance (finance.record: it is a ledger entry). */
export default async function NewOpeningPage() {
    await requirePermission("finance.record");
    const t = await getTranslations("Finance.settings");
    const locale = await getLocale();

    const supabase = await createClient();
    const [funds, accounts] = await Promise.all([
        supabase
            .from("funds")
            .select("id, name_en, name_vi")
            .is("archived_at", null)
            .order("sort_order")
            .order("name_en"),
        supabase
            .from("money_accounts")
            .select("id, name")
            .is("archived_at", null)
            .order("sort_order")
            .order("name"),
    ]);
    if (funds.error) throw funds.error;
    if (accounts.error) throw accounts.error;

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.newOpening")}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
                description={t("opening.intro")}
            />
            <FreshForm>
                <OpeningForm
                    funds={funds.data.map((f) => ({
                        id: f.id,
                        name: fundName(f, locale),
                    }))}
                    accounts={accounts.data}
                    today={todayInVietnam()}
                />
            </FreshForm>
        </section>
    );
}
