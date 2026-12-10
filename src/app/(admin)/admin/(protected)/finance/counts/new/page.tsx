import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import { CountForm } from "../CountForm";
import { countFunds } from "../data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.counts");
    return { title: t("newTitle") };
}

/** A new offering count: today, into the offering fund (006 US2). */
export default async function NewCountPage() {
    await requirePermission("offering_counts.enter");
    const t = await getTranslations("Finance.counts");
    const locale = await getLocale();
    const funds = await countFunds(locale);
    const first = funds.find((f) => f.receivesOfferings) ?? funds[0];

    return (
        <section className="mx-auto flex w-full max-w-3xl flex-col gap-6">
            <PageHeader
                title={t("newTitle")}
                crumbs={[{ label: t("title"), href: "/admin/finance/counts" }]}
            />
            <CountForm
                funds={funds}
                defaults={{
                    serviceDate: todayInVietnam(),
                    serviceName: "",
                    note: "",
                    lines: [{ fundId: first?.id ?? "", amount: "" }],
                }}
            />
        </section>
    );
}
