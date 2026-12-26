import { FreshForm } from "@/components/admin/FreshForm";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import { TransactionForm } from "../TransactionForm";
import { ledgerChoices } from "../data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.ledger");
    return { title: t("newTitle") };
}

/** Record an income or expense (006 US4, finance.record). */
export default async function NewTransactionPage({
    searchParams,
}: PageProps<"/admin/finance/entries/new">) {
    await requirePermission("finance.record");
    const t = await getTranslations("Finance.ledger");
    const locale = await getLocale();
    const { kind, fund } = await searchParams;
    const choices = await ledgerChoices(locale);
    const funds = choices.funds.filter((f) => !f.archived);
    const accounts = choices.accounts.filter((a) => !a.archived);
    // Opened from a fund's page: that fund is chosen and the page leads back to it.
    const fromFund = funds.find((f) => f.id === fund);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("newTitle")}
                crumbs={
                    fromFund
                        ? [
                              {
                                  label: fromFund.name,
                                  href: `/admin/finance?fund=${fromFund.id}`,
                              },
                          ]
                        : [{ label: t("title"), href: "/admin/finance" }]
                }
            />
            <FreshForm>
                <TransactionForm
                    funds={funds}
                    accounts={accounts}
                    categories={choices.categories.filter((c) => !c.archived)}
                    defaults={{
                        kind: kind === "expense" ? "expense" : "income",
                        occurredOn: todayInVietnam(),
                        fundId: fromFund?.id ?? funds[0]?.id ?? "",
                        accountId: accounts[0]?.id ?? "",
                        amount: "",
                        categoryId: "",
                        description: "",
                        donorPersonId: "",
                    }}
                />
            </FreshForm>
        </section>
    );
}
