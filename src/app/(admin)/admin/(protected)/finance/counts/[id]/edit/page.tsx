import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/admin/PageHeader";
import { requirePermission } from "@/lib/auth/permissions";
import { formatVndNumber } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import { CountForm } from "../../CountForm";
import { COUNT_COLUMNS, countFunds, type CountRow } from "../../data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.counts");
    return { title: t("editTitle") };
}

/**
 * The person who made a count corrects it while it waits or after a mismatch (006 US2).
 * Saved lines change fund or amount but stay (plan D4); the count then waits again.
 */
export default async function EditCountPage({
    params,
}: PageProps<"/admin/finance/counts/[id]/edit">) {
    const user = await requirePermission("offering_counts.enter");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) notFound();
    const t = await getTranslations("Finance.counts");
    const locale = await getLocale();

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("offering_counts")
        .select(COUNT_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    const count = data as CountRow | null;
    if (
        !count ||
        count.created_by !== user.id ||
        !["pending", "mismatch"].includes(count.status)
    ) {
        notFound();
    }
    const lines = count.offering_count_lines;
    const funds = await countFunds(
        locale,
        lines.map((l) => l.fund_id),
    );

    return (
        <section className="mx-auto flex w-full max-w-3xl flex-col gap-6">
            <PageHeader
                title={t("editTitle")}
                crumbs={[
                    { label: t("title"), href: "/admin/finance/counts" },
                    {
                        label: count.service_name,
                        href: `/admin/finance/counts/${count.id}`,
                    },
                ]}
            />
            <CountForm
                funds={funds}
                countId={count.id}
                version={count.version}
                defaults={{
                    serviceDate: count.service_date,
                    serviceName: count.service_name,
                    note: count.note ?? "",
                    lines: lines.map((l) => ({
                        fundId: l.fund_id,
                        amount: formatVndNumber(l.amount, locale),
                        fromFundId: l.fund_id,
                    })),
                }}
            />
        </section>
    );
}
