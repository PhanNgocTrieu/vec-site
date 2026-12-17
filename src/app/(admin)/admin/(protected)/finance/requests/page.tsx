import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight, Plus, ReceiptText } from "lucide-react";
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
import { formatDay } from "@/lib/finance/format";
import { formatVnd } from "@/lib/finance/money";
import { createClient } from "@/lib/supabase/server";
import {
    REQUEST_COLUMNS,
    groupNames,
    requestPeople,
    type RequestRow,
} from "./data";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.requests");
    return { title: t("title") };
}

const DONE = ["sent", "cancelled"] as const;

/**
 * Expense requests (006 US7). Everyone sees their own; reviewers (Core Team, Core Team
 * Leader, Head Unit) see those waiting for them; finance.record sees the approved ones to
 * pay; finance viewers and reviewers see them all. RLS shows requesters only their own.
 */
export default async function ExpenseRequestsPage() {
    const user = await requireAnyPermission([
        "expense_requests.create",
        "expense_requests.review",
        "finance.view",
    ]);
    const t = await getTranslations("Finance.requests");
    const locale = await getLocale();
    const create = can(user, "expense_requests.create");
    const review = can(user, "expense_requests.review");
    const record = can(user, "finance.record");
    const viewAll = review || can(user, "finance.view");

    const supabase = await createClient();
    const { data, error } = await supabase
        .from("expense_requests")
        .select(REQUEST_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(300);
    if (error) throw error;
    const rows = (data ?? []) as RequestRow[];
    const [people, groups] = await Promise.all([
        requestPeople(rows),
        groupNames(user, locale),
    ]);

    const toReview = rows.filter(
        (r) => r.status === "pending" && r.requested_by !== user.id,
    );
    const toPay = rows.filter((r) => r.status === "approved");
    const mine = rows.filter((r) => r.requested_by === user.id);

    const list = (
        key: "toReview" | "toPay" | "mine" | "all",
        items: RequestRow[],
    ) => (
        <DataTableCard
            headingId={`requests-${key}`}
            title={t(`${key}.title`)}
            count={items.length}
            empty={
                items.length === 0 ? (
                    <EmptyState
                        icon={ReceiptText}
                        headingLevel="h3"
                        title={t(`${key}.empty`)}
                    />
                ) : undefined
            }
            cards={
                <RowCards>
                    {items.map((r) => (
                        <RowCard key={r.id} className="p-0">
                            <Link
                                href={`/admin/finance/requests/${r.id}`}
                                className="hover:bg-muted/50 focus-visible:ring-ring flex min-h-12 items-center gap-3 px-4 py-3 focus-visible:ring-2 focus-visible:outline-none"
                            >
                                <div className="flex min-w-0 flex-1 flex-col gap-1">
                                    <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                        <span className="break-words">
                                            {r.purpose}
                                        </span>
                                        <StatusBadge
                                            domain="expenseRequest"
                                            status={r.status}
                                            label={t(`status.${r.status}`)}
                                        />
                                    </p>
                                    <p className="text-muted-foreground text-sm">
                                        {[
                                            formatDay(
                                                r.created_at.slice(0, 10),
                                                locale,
                                            ),
                                            r.requested_by &&
                                                people.get(r.requested_by),
                                            r.group_id &&
                                                groups.byId.get(r.group_id),
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </p>
                                </div>
                                <span className="tabular text-ink font-semibold whitespace-nowrap">
                                    {formatVnd(r.amount_estimate, locale)}
                                </span>
                                <ChevronRight
                                    aria-hidden
                                    className="text-ink-muted size-4 shrink-0"
                                />
                            </Link>
                        </RowCard>
                    ))}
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
                    create && (
                        <Button asChild className="h-10 px-4">
                            <Link href="/admin/finance/requests/new">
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
            {review && list("toReview", toReview)}
            {record && list("toPay", toPay)}
            {create && list("mine", mine)}
            {viewAll && list("all", rows)}
        </div>
    );
}
