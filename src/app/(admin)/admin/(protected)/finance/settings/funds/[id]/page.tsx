import { FreshForm } from "@/components/admin/FreshForm";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { fundName } from "@/lib/finance/summary";
import { createClient } from "@/lib/supabase/server";
import { FundForm } from "../../FundForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Edit a fund (finance.manage_funds). */
export default async function EditFundPage({
    params,
}: PageProps<"/admin/finance/settings/funds/[id]">) {
    await requirePermission("finance.manage_funds");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.settings");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data: fund, error } = await supabase
        .from("funds")
        .select(
            "id, name_en, name_vi, description_en, description_vi, receives_offerings",
        )
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!fund) notFound();

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.editFund", { name: fundName(fund, locale) })}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
            />
            <FreshForm>
                <FundForm
                    fundId={fund.id}
                    defaults={{
                        nameEn: fund.name_en ?? "",
                        nameVi: fund.name_vi ?? "",
                        descriptionEn: fund.description_en ?? "",
                        descriptionVi: fund.description_vi ?? "",
                        receivesOfferings: fund.receives_offerings,
                    }}
                />
            </FreshForm>
        </section>
    );
}
