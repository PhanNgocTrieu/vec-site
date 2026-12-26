import { FreshForm } from "@/components/admin/FreshForm";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { AccountForm } from "../../AccountForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

/** Edit a money account (finance.manage_funds). */
export default async function EditAccountPage({
    params,
}: PageProps<"/admin/finance/settings/accounts/[id]">) {
    await requirePermission("finance.manage_funds");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.settings");

    const supabase = await createClient();
    const { data: account, error } = await supabase
        .from("money_accounts")
        .select("id, kind, name, bank_name, account_last4")
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!account) notFound();

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("form.editAccount", { name: account.name })}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/settings" },
                ]}
            />
            <FreshForm>
                <AccountForm
                    accountId={account.id}
                    defaults={{
                        kind: account.kind === "bank" ? "bank" : "cash",
                        name: account.name,
                        bankName: account.bank_name ?? "",
                        accountLast4: account.account_last4 ?? "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
