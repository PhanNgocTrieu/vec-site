import type { Metadata } from "next";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarCheck } from "lucide-react";
import {
    DataTableCard,
    RowCard,
    RowCards,
} from "@/components/admin/DataTableCard";
import { DoneToast } from "@/components/admin/DoneToast";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/ui/status-badge";
import { can, requirePermission } from "@/lib/auth/permissions";
import { formatMoment, formatMonth } from "@/lib/finance/format";
import { nextMonth } from "@/lib/finance/ledger";
import { todayInVietnam } from "@/lib/finance/periods";
import { createClient } from "@/lib/supabase/server";
import { CloseMonth, ReopenMonth } from "./PeriodActions";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.periods");
    return { title: t("title") };
}

const DONE = ["closed", "reopened"] as const;

/**
 * Accounting periods (006 US8): each month from the first entry to this one, open or
 * closed, with its history (who closed or reopened it, when, why). The Treasurer closes
 * the earliest open month; the latest closed month can be reopened with a reason. The
 * database enforces the order and makes closed months read-only.
 */
export default async function AccountingPeriodsPage() {
    const user = await requirePermission("finance.view");
    const t = await getTranslations("Finance.periods");
    const locale = await getLocale();
    const record = can(user, "finance.record");
    const reopen = can(user, "finance.reopen");
    const thisMonth = todayInVietnam().slice(0, 7);

    const supabase = await createClient();
    const [first, periods, events, counts] = await Promise.all([
        supabase
            .from("finance_transactions")
            .select("occurred_on")
            .order("occurred_on")
            .limit(1)
            .maybeSingle(),
        supabase
            .from("accounting_periods")
            .select("month, closed_at, closed_by"),
        supabase
            .from("accounting_period_events")
            .select("id, month, action, reason, actor_id, at")
            .order("at", { ascending: false }),
        supabase
            .from("offering_counts")
            .select("service_date")
            .eq("status", "confirmed"),
    ]);
    for (const r of [first, periods, events, counts])
        if (r.error) throw r.error;

    // Months from the first entry (or the first closed month) to this one, newest first.
    const starts = [
        first.data?.occurred_on.slice(0, 7),
        ...(periods.data ?? []).map((p) => p.month.slice(0, 7)),
        thisMonth,
    ].filter((m): m is string => !!m);
    const months: string[] = [];
    for (let m = starts.sort()[0]; m <= thisMonth; m = nextMonth(m))
        months.push(m);
    months.reverse();

    const closedAt = new Map(
        (periods.data ?? [])
            .filter((p) => p.closed_at)
            .map((p) => [p.month.slice(0, 7), p]),
    );
    const firstOpen = [...months].reverse().find((m) => !closedAt.has(m));
    const lastClosed = months.find((m) => closedAt.has(m));
    const unposted = (m: string) =>
        (counts.data ?? []).filter((c) => c.service_date.startsWith(m)).length;
    const history = (m: string) =>
        (events.data ?? []).filter((e) => e.month.startsWith(m));

    const ids = [
        ...new Set(
            (events.data ?? [])
                .map((e) => e.actor_id)
                .filter((v): v is string => !!v),
        ),
    ];
    const names = ids.length
        ? await supabase.rpc("finance_actor_names", { p_ids: ids })
        : { data: [], error: null };
    if (names.error) throw names.error;
    const nameOf = new Map((names.data ?? []).map((n) => [n.id, n.full_name]));

    return (
        <div className="flex flex-col gap-6">
            <PageHeader title={t("title")} description={t("intro")} />
            <Suspense>
                <DoneToast
                    messages={Object.fromEntries(
                        DONE.map((d) => [d, t(`done.${d}`)]),
                    )}
                />
            </Suspense>
            <DataTableCard
                headingId="periods"
                title={t("months")}
                count={months.length}
                empty={
                    months.length === 0 ? (
                        <EmptyState
                            icon={CalendarCheck}
                            headingLevel="h3"
                            title={t("empty")}
                        />
                    ) : undefined
                }
                cards={
                    <RowCards>
                        {months.map((m) => {
                            const label = formatMonth(`${m}-01`, locale);
                            const closed = closedAt.has(m);
                            const pending = unposted(m);
                            return (
                                <RowCard
                                    key={m}
                                    className="sm:flex-row sm:items-start sm:justify-between"
                                >
                                    <div
                                        className="flex min-w-0 flex-col gap-1"
                                        data-month={m}
                                    >
                                        <p className="text-ink flex flex-wrap items-center gap-2 font-semibold">
                                            {label}
                                            <StatusBadge
                                                tone={
                                                    closed
                                                        ? "neutral"
                                                        : "success"
                                                }
                                                label={
                                                    closed
                                                        ? t("closed")
                                                        : t("open")
                                                }
                                            />
                                        </p>
                                        {pending > 0 && !closed && (
                                            <p className="text-warning-fg text-sm">
                                                {t("unposted", {
                                                    count: pending,
                                                })}
                                            </p>
                                        )}
                                        {history(m).length > 0 && (
                                            <ul className="text-muted-foreground flex flex-col gap-0.5 text-sm">
                                                {history(m).map((e) => (
                                                    <li key={e.id}>
                                                        {t(
                                                            `event.${e.action}`,
                                                            {
                                                                name:
                                                                    (e.actor_id &&
                                                                        nameOf.get(
                                                                            e.actor_id,
                                                                        )) ||
                                                                    t(
                                                                        "someone",
                                                                    ),
                                                                time: formatMoment(
                                                                    e.at,
                                                                    locale,
                                                                ),
                                                            },
                                                        )}
                                                        {e.reason &&
                                                            `: ${e.reason}`}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {record && m === firstOpen && (
                                            <CloseMonth
                                                month={m}
                                                label={label}
                                                unposted={pending}
                                            />
                                        )}
                                        {reopen && m === lastClosed && (
                                            <ReopenMonth
                                                month={m}
                                                label={label}
                                            />
                                        )}
                                    </div>
                                </RowCard>
                            );
                        })}
                    </RowCards>
                }
            />
        </div>
    );
}
