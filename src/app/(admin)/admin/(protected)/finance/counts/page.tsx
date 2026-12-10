import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight, Coins, Plus } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requireAnyPermission } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import {
    COUNT_COLUMNS,
    actorNames,
    countTotalText,
    formatServiceDate,
    type CountRow,
} from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.counts");
    return { title: t("title") };
}

const DONE = ["added", "saved", "confirmed", "mismatch", "posted"] as const;
const RECENT = 20;

/**
 * Offering counts (006 US2, US3), phone first. Counters see the counts waiting for a
 * second person and their own recent ones (RLS shows them nothing else); the Treasurer
 * sees the confirmed counts to post; finance viewers see every count.
 */
export default async function OfferingCountsPage() {
    const user = await requireAnyPermission([
        "offering_counts.enter",
        "finance.view",
    ]);
    const t = await getTranslations("Finance.counts");
    const locale = await getLocale();
    const enter = can(user, "offering_counts.enter");
    const record = can(user, "finance.record");
    const viewAll = can(user, "finance.view");

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("offering_counts")
        .select(COUNT_COLUMNS)
        .order("service_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200);
    if (error) throw error;
    const counts = (data ?? []) as CountRow[];
    const names = await actorNames(counts);

    const waiting = counts.filter(
        (c) => c.status === "pending" && c.created_by !== user.id,
    );
    const mine = counts
        .filter((c) => c.created_by === user.id)
        .slice(0, RECENT);
    const toPost = counts.filter((c) => c.status === "confirmed");

    const list = (
        key: "waiting" | "mine" | "toPost" | "all",
        rows: CountRow[],
    ) => (
        <DataTableCard
            headingId={`counts-${key}`}
            title={t(`${key}.title`)}
            count={rows.length}
            empty={
                rows.length === 0 ? (
                    <EmptyState
                        icon={Coins}
                        headingLevel="h3"
                        title={t(`${key}.empty`)}
                    />
                ) : undefined
            }
            cards={
                <RowCards>
                    {rows.map((c) => {
                        const date = formatServiceDate(c.service_date, locale);
                        return (
                            <RowCard key={c.id} className="p-0">
                                <Link
                                    href={`/admin/finance/counts/${c.id}`}
                                    className="hover:bg-muted/50 focus-visible:ring-ring flex min-h-12 items-center gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:outline-none"
                                >
                                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                                        <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                            <span className="break-words">
                                                {c.service_name}
                                            </span>
                                            <StatusBadge
                                                domain="offeringCount"
                                                status={c.status}
                                                label={t(`status.${c.status}`)}
                                            />
                                        </p>
                                        <p className="text-muted-foreground text-sm">
                                            {date}
                                            {c.created_by &&
                                                names.has(c.created_by) &&
                                                ` · ${t("madeBy", { name: names.get(c.created_by)! })}`}
                                        </p>
                                    </div>
                                    <span className="tabular text-ink font-semibold whitespace-nowrap">
                                        {countTotalText(c, locale)}
                                    </span>
                                    <ChevronRight
                                        aria-hidden
                                        className="text-ink-muted size-4 shrink-0"
                                    />
                                </Link>
                            </RowCard>
                        );
                    })}
                </RowCards>
            }
        />
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={
                    enter && (
                        <Button asChild className="h-12 px-5">
                            <Link href="/admin/finance/counts/new">
                                <Plus aria-hidden />
                                {t("add")}
                            </Link>
                        </Button>
                    )
                }
            />
            <Suspense>
                <DoneToast
                    messages={Object.fromEntries(
                        DONE.map((d) => [d, t(`done.${d}`)]),
                    )}
                />
            </Suspense>
            {record && list("toPost", toPost)}
            {enter && list("waiting", waiting)}
            {enter && list("mine", mine)}
            {viewAll && list("all", counts)}
        </div>
    );
}
