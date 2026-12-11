import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import { ledgerChoices } from "../data";
import { TransferForm } from "./TransferForm";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.ledger");
    return { title: t("transferTitle") };
}

/** Move money between funds or money accounts (006 US4, finance.record). */
export default async function TransferPage() {
    await requirePermission("finance.record");
    const t = await getTranslations("Finance.ledger");
    const locale = await getLocale();
    const choices = await ledgerChoices(locale);
    const funds = choices.funds.filter((f) => !f.archived);
    const accounts = choices.accounts.filter((a) => !a.archived);

    return (
        <section className="flex flex-col gap-6">
            <PageHeader
                title={t("transferTitle")}
                description={t("transferIntro")}
                crumbs={[{ label: t("title"), href: "/admin/finance/ledger" }]}
            />
            <TransferForm
                funds={funds}
                accounts={accounts}
                defaults={{
                    occurredOn: todayInVietnam(),
                    fromFundId: funds[0]?.id ?? "",
                    fromAccountId: accounts[0]?.id ?? "",
                    toFundId: funds[0]?.id ?? "",
                    toAccountId: accounts[1]?.id ?? accounts[0]?.id ?? "",
                    amount: "",
                    description: "",
                }}
            />
        </section>
    );
}
