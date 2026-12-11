import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
    ChevronLeft,
    ChevronRight,
    FileSpreadsheet,
    PiggyBank,
    Printer,
} from "lucide-react";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { requirePermission } from "@/lib/auth/permissions";
import { todayInVietnam } from "@/lib/finance/periods";
import {
    isFuture,
    periodQuery,
    periodRange,
    reportPeriod,
    shiftPeriod,
    switchKind,
    type ReportPeriod,
} from "@/lib/finance/report";
import { cn } from "@/lib/utils";
import { loadMonthNotes, loadReport } from "./data";
import { periodTitle } from "./labels";
import { PeriodStatus } from "./PeriodStatus";
import { MonthReview, ReportComments } from "./ReportComments";
import { ReportView } from "./ReportView";

// Admin pages render per request (see the admin layout).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("Finance.reports");
    return { title: t("title") };
}

const KINDS = ["month", "quarter", "year"] as const;

/**
 * Finance reports (006 US9, US10; plan D16–D18): a month, a quarter or a year, by fund
 * and category, voided entries apart; Excel and a print page for PDF; on a month, whether
 * it is closed or was reopened, who checked it, and the comments. finance.view only:
 * everyone else has the totals on the finance overview.
 */
export default async function FinanceReportsPage({
    searchParams,
}: PageProps<"/admin/finance/reports">) {
    const user = await requirePermission("finance.view");
    const t = await getTranslations("Finance.reports");
    const locale = await getLocale();
    const params = await searchParams;
    const today = todayInVietnam();
    const period = reportPeriod(params, today);
    const month = period.kind === "month" ? periodRange(period).from : null;

    const [report, notes, title] = await Promise.all([
        loadReport(period, locale),
        month ? loadMonthNotes(month, user.id) : null,
        periodTitle(period),
    ]);

    const fundParam = Array.isArray(params.fund) ? params.fund[0] : params.fund;
    const fundId = report.funds.some((f) => f.id === fundParam)
        ? fundParam
        : undefined;
    const href = (p: ReportPeriod, fund?: string) =>
        `/admin/finance/reports?${periodQuery(p)}${fund ? `&fund=${fund}` : ""}`;
    const query = periodQuery(period);
    const earlier = shiftPeriod(period, -1);
    const later = shiftPeriod(period, 1);

    const files = (
        <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="h-10 px-4">
                <a href={`/admin/finance/reports/export?kind=report&${query}`}>
                    <FileSpreadsheet aria-hidden />
                    {t("actions.excel")}
                </a>
            </Button>
            <Button asChild variant="outline" className="h-10 px-4">
                <Link
                    href={`/admin/finance/reports/print?kind=report&${query}`}
                >
                    <Printer aria-hidden />
                    {t("actions.print")}
                </Link>
            </Button>
        </div>
    );

    const periodNav = (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <ul className="flex flex-wrap gap-2" aria-label={t("kindNav")}>
                {KINDS.map((k) => {
                    const current = k === period.kind;
                    return (
                        <li key={k}>
                            <Link
                                href={href(switchKind(period, k, today))}
                                aria-current={current ? "true" : undefined}
                                className={cn(
                                    "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium",
                                    current
                                        ? "bg-primary text-primary-foreground border-primary"
                                        : "border-line text-ink hover:bg-muted",
                                )}
                            >
                                {t(`kinds.${k}`)}
                            </Link>
                        </li>
                    );
                })}
            </ul>
            <nav
                aria-label={t("periodNav")}
                className="flex items-center gap-1"
            >
                <Button asChild variant="outline" size="icon">
                    <Link href={href(earlier)} aria-label={t("previous")}>
                        <ChevronLeft aria-hidden />
                    </Link>
                </Button>
                <span className="text-ink min-w-40 px-2 text-center font-semibold">
                    {title}
                </span>
                {isFuture(later, today) ? (
                    <Button
                        variant="outline"
                        size="icon"
                        disabled
                        aria-label={t("next")}
                    >
                        <ChevronRight aria-hidden />
                    </Button>
                ) : (
                    <Button asChild variant="outline" size="icon">
                        <Link href={href(later)} aria-label={t("next")}>
                            <ChevronRight aria-hidden />
                        </Link>
                    </Button>
                )}
            </nav>
        </div>
    );

    const quarterFiles = period.kind === "quarter" && (
        <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="h-10 px-4">
                <a
                    href={`/admin/finance/reports/export?kind=expenses&${query}`}
                >
                    <FileSpreadsheet aria-hidden />
                    {t("actions.expensesExcel")}
                </a>
            </Button>
            <Button asChild variant="outline" className="h-10 px-4">
                <Link
                    href={`/admin/finance/reports/print?kind=expenses&${query}`}
                >
                    <Printer aria-hidden />
                    {t("actions.expensesPrint")}
                </Link>
            </Button>
        </div>
    );

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title={t("title")}
                description={t("intro")}
                actions={files}
            />
            {periodNav}
            {notes && <PeriodStatus notes={notes} />}
            {report.funds.length === 0 ? (
                <div className="border-line bg-surface rounded-card border">
                    <EmptyState
                        icon={PiggyBank}
                        title={t("emptyTitle")}
                        body={t("emptyBody")}
                    />
                </div>
            ) : (
                <>
                    {quarterFiles}
                    <ReportView
                        report={report}
                        kind={period.kind}
                        fundId={fundId}
                        fundHref={(fund) => href(period, fund)}
                    />
                </>
            )}
            {notes && month && (
                <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
                    <MonthReview
                        month={month.slice(0, 7)}
                        reviews={notes.reviews}
                        canReview={notes.canComment}
                    />
                    <ReportComments
                        month={month.slice(0, 7)}
                        comments={notes.comments}
                        canComment={notes.canComment}
                    />
                </div>
            )}
        </div>
    );
}
