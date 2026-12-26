import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { formatVndNumber } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import { TransactionForm } from "../../TransactionForm";
import { TX_COLUMNS, donorNames, ledgerChoices } from "../../data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.ledger");
    return { title: t("editTitle") };
}

/**
 * Correct an income or expense (006 US4); the audit log keeps before
 * and after. Opening balances and voided rows are not edited.
 */
export default async function EditTransactionPage({
    params,
}: PageProps<"/admin/finance/entries/[id]/edit">) {
    await requirePermission("finance.record");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.ledger");
    const locale = await getLocale();
    const supabase = await createClient();
    const { data: tx, error } = await supabase
        .from("finance_transactions")
        .select(TX_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!tx || tx.voided_at || !["income", "expense"].includes(tx.kind)) {
        notFound();
    }
    const [choices, donors] = await Promise.all([
        ledgerChoices(locale),
        donorNames([tx.donor_person_id]),
    ]);
    const keep = (
        c: { id: string; archived: boolean },
        current: string | null,
    ) => !c.archived || c.id === current;

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("editTitle")}
                crumbs={[
                    {
                        label:
                            choices.funds.find((f) => f.id === tx.fund_id)
                                ?.name ?? t("title"),
                        href: `/admin/finance?fund=${tx.fund_id}`,
                    },
                    {
                        label: t("entry"),
                        href: `/admin/finance/entries/${tx.id}`,
                    },
                ]}
            />
            <FreshForm>
                <TransactionForm
                    txId={tx.id}
                    version={tx.version}
                    funds={choices.funds.filter((f) => keep(f, tx.fund_id))}
                    accounts={choices.accounts.filter((a) =>
                        keep(a, tx.account_id),
                    )}
                    categories={choices.categories.filter((c) =>
                        keep(c, tx.category_id),
                    )}
                    donor={
                        tx.donor_person_id
                            ? {
                                  id: tx.donor_person_id,
                                  name: donors.get(tx.donor_person_id) ?? "—",
                              }
                            : null
                    }
                    defaults={{
                        kind: tx.kind as "income" | "expense",
                        occurredOn: tx.occurred_on,
                        fundId: tx.fund_id,
                        accountId: tx.account_id,
                        amount: formatVndNumber(tx.amount, locale),
                        categoryId: tx.category_id ?? "",
                        description: tx.description ?? "",
                        donorPersonId: tx.donor_person_id ?? "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
